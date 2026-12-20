import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MentorMentees from './MentorMentees';
import { mentorsApi } from '@/api/mentors';
import { mentorshipsApi } from '@/api/mentorships';
import { analyzeTranscriptText, encodeTranscriptNotes, TRANSCRIPT_MILESTONE } from '@/utils/menteeTranscript';

describe('MentorMentees', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'ML Lead',
      company: 'Acme',
      industry: 'Technology',
      years_experience: 6,
      skills: ['Python', 'MLOps'],
      specializations: ['ML Systems'],
      available_slots: ['Mon 18:00-19:00', 'Wed 18:00-19:00'],
      is_available: true,
      max_mentees: 4,
    });
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: 'rel-rohan', status: 'active', started_at: '2026-11-10T10:00:00Z' },
        student: {
          id: 'stu-rohan',
          display_name: 'Rohan Mehta',
          email: 'rohan@mentorlink.local',
          program: 'BS in Data Science & Applications',
          academic_level: 'Degree Level',
          skills: ['Python', 'SQL'],
        },
        session_summary: { total: 2, completed: 1 },
      },
      {
        relationship: { id: 'rel-karan', status: 'active', started_at: '2026-11-12T10:00:00Z' },
        student: {
          id: 'stu-karan',
          display_name: 'Karan Malhotra',
          email: 'karan@mentorlink.local',
          program: 'BS in Electronic Systems',
          academic_level: 'Diploma Level',
          skills: ['C', 'Verilog'],
        },
        session_summary: { total: 2, completed: 1 },
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockImplementation(async (relId: string) => {
      if (relId === 'rel-rohan') {
        return [
          {
            id: 's-rohan-done',
            relationship_id: 'rel-rohan',
            topic: 'ML Project Architecture',
            scheduled_at: '2026-12-07T14:00:00Z',
            completed_at: '2026-12-09T11:30:00Z',
            duration_minutes: 45,
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            notes: 'Reviewed inference pipeline and data loaders.',
          },
          {
            id: 's-rohan-next',
            relationship_id: 'rel-rohan',
            topic: 'Follow-up Sync',
            scheduled_at: '2026-12-22T18:00:00Z',
            duration_minutes: 45,
            status: 'scheduled',
            mentor_confirmed: false,
            student_confirmed: false,
          },
        ];
      }
      return [
        {
          id: 's-karan-done',
          relationship_id: 'rel-karan',
          topic: 'Introductory Call',
          scheduled_at: '2026-11-18T10:00:00Z',
          duration_minutes: 30,
          status: 'completed',
          mentor_confirmed: true,
          student_confirmed: true,
        },
        {
          id: 's-karan-conf',
          relationship_id: 'rel-karan',
          topic: 'Resume Review',
          scheduled_at: '2026-11-23T10:00:00Z',
          duration_minutes: 45,
          status: 'scheduled',
          mentor_confirmed: true,
          student_confirmed: false,
        },
      ];
    });
    vi.spyOn(mentorshipsApi, 'getSessionPlan').mockResolvedValue({
      relationship_id: 'rel-rohan',
      total_sessions: 1,
      completed_sessions: 0,
      scheduled_sessions: 0,
      remaining_suggestions: 0,
      next_suggested: null,
      items: [],
      suggested_slots: [],
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getProgressReports').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: true,
      relationship_id: 'rel-rohan',
      student_name: 'Rohan Mehta',
      target_role: 'ML Engineer',
      alignment_percent: 60,
      axes: [
        { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.78 },
        { skill: 'MLOps', tier: 'in_progress', target_score: 0.9, current_score: 0.45 },
        { skill: 'Kubernetes', tier: 'target_gaps', target_score: 0.95, current_score: 0.15 },
      ],
    });
  });

  it('places detailed calendar at top with session management tabs and an uncluttered mentees menu below', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    const calendarRegion = await screen.findByRole('region', { name: 'Schedule Calendar' });
    const menuNav = screen.getByRole('navigation', { name: 'Mentees Menu' });
    expect(
      calendarRegion.compareDocumentPosition(menuNav) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Top calendar shows Scheduled (2) and Concluded (2) tabs across mentees
    await user.click(screen.getByRole('button', { name: /^Scheduled \(2\)$/i }));
    expect(await screen.findByText('Confirmed Scheduled')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Concluded \(2\)$/i }));
    expect(await screen.findByText('Introductory Call')).toBeInTheDocument();

    // Clicking actual concluded date (Dec 9) on Day view still displays the concluded date and original scheduled date
    await user.click(screen.getByRole('button', { name: /(?:Dec 9|9 Dec), concluded session/i }));
    expect(await screen.findByText(/Originally scheduled:\s*(?:Dec 7|7 Dec)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Concluded:\s*.*(?:Dec 9|9 Dec)/i).length).toBeGreaterThan(0);

    // Opening Post-Session Note on a concluded session also includes the Session Date & Time field
    await user.click(screen.getAllByRole('button', { name: /Edit Feedback/i })[0]);
    expect(
      (screen.getByLabelText(/^Session Date & Time$/i) as HTMLInputElement).value,
    ).toMatch(/^2026-12-09T/);
    await user.click(screen.getByRole('button', { name: /Close post-session progress modal/i }));

    // Clicking scheduled date (Dec 22) in Day view still displays full date + time on the session card
    await user.click(screen.getByRole('button', { name: /(?:Dec 22|22 Dec), scheduled session/i }));
    expect(await screen.findByText(/(?:Dec 22|22 Dec),.*· 45m · Rohan Mehta/i)).toBeInTheDocument();

    // Send Detailed Report is disabled on radar card when only 1/2 sessions are concluded
    expect(screen.getByRole('button', { name: /^Send Detailed Report$/i })).toBeDisabled();

    // Below calendar: select Karan from Mentees Menu and see confirmed scheduled & concluded sessions
    await user.click(screen.getByRole('button', { name: /Karan Malhotra/i }));
    expect((await screen.findAllByText('Confirmed')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Resume Review').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Introductory Call').length).toBeGreaterThan(0);
    expect(screen.getByText(/Concluded:\s*Nov 18/i)).toBeInTheDocument();

    // Can open Schedule Session directly from top calendar
    await user.click(screen.getAllByRole('button', { name: /^Schedule Session$/i })[0]);
    expect(await screen.findByText('Schedule Mentorship Session')).toBeInTheDocument();
  });

  it('enables Send Detailed Report when all sessions are completed (2/2) on MentorMentees', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockImplementation(async (relId: string) => {
      if (relId === 'rel-rohan') {
        return [
          {
            id: 's1',
            relationship_id: 'rel-rohan',
            topic: 'MLOps Foundations',
            scheduled_at: '2026-12-03T14:00:00Z',
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            mentor_feedback: 'Solid understanding of Kubernetes pods.',
          },
          {
            id: 's2',
            relationship_id: 'rel-rohan',
            topic: 'CI/CD Pipeline',
            scheduled_at: '2026-12-08T14:00:00Z',
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            mentor_feedback: 'Clean automation setup and tests.',
          },
        ];
      }
      return [];
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 't1',
        relationship_id: 'rel-rohan',
        goal_title: 'Set up Kubernetes health probe',
        milestone: 'Infrastructure',
        progress_percent: 100,
        task_completed: true,
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    const cardReportBtn = await screen.findByRole('button', {
      name: /^Send Detailed Report$/i,
    });
    expect(cardReportBtn).toBeEnabled();

    // Skill Radar and Complete History render stacked below the Selected Mentee profile card
    const planHeaderBtn = screen.getByRole('button', { name: /Session Plan/i });
    const radarHeading = screen.getByText('Mentee Skill Radar');
    const historyRegion = screen.getByRole('region', { name: 'Mentee Complete History' });
    expect(
      planHeaderBtn.compareDocumentPosition(radarHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      radarHeading.compareDocumentPosition(historyRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByText('Set up Kubernetes health probe').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Solid understanding of Kubernetes pods/i).length).toBeGreaterThan(0);

    await user.click(cardReportBtn);
    expect(await screen.findByText(/Mentorship Growth Report · Rohan Mehta/i)).toBeInTheDocument();
  });

  it('displays reschedules, feedbacks, and allotted tasks filters in Complete History on MentorMentees', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 's-resched-1',
        relationship_id: 'rel-rohan',
        topic: 'Latency Profiling',
        scheduled_at: '2026-12-01T14:00:00Z',
        duration_minutes: 45,
        status: 'cancelled',
        notes: 'Cancelled by mentor: Rescheduled to Dec 10',
      },
      {
        id: 's-done-2',
        relationship_id: 'rel-rohan',
        topic: 'Latency Profiling',
        scheduled_at: '2026-12-10T14:00:00Z',
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Measured p99 improvements cleanly.',
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 't-hist-1',
        relationship_id: 'rel-rohan',
        goal_title: 'Run k6 load test suite',
        milestone: 'Backend Engineering',
        progress_percent: 0,
        task_completed: false,
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Complete History · Rohan Mehta/i)).toBeInTheDocument();
    expect(screen.getByText('Rescheduled')).toBeInTheDocument();
    expect(screen.getByText(/Cancelled by mentor: Rescheduled to Dec 10/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Allotted Tasks \(1\)/i }));
    expect(screen.getByText('Run k6 load test suite')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Feedbacks \(1\)/i }));
    expect(screen.getByText(/Measured p99 improvements cleanly/i)).toBeInTheDocument();
  });

  it('opens a readable Session Plan modal without spider chart/metrics and lets mentor add a custom session', async () => {
    vi.spyOn(mentorshipsApi, 'getSessionPlan').mockResolvedValue({
      relationship_id: 'rel-rohan',
      target_role: 'ML Engineer',
      total_sessions: 3,
      completed_sessions: 1,
      scheduled_sessions: 1,
      remaining_suggestions: 1,
      next_suggested: {
        key: 'focus:kubernetes',
        order: 3,
        title: 'Kubernetes for ML Engineer',
        objective: 'Deploy containerized inference pods with readiness checks.',
        status: 'suggested',
        suggested_duration_minutes: 45,
      },
      items: [
        {
          order: 1,
          title: 'ML Project Architecture',
          objective: 'Completed and confirmed by both of you.',
          status: 'done',
          suggested_duration_minutes: 45,
        },
        {
          order: 2,
          title: 'Follow-up Sync',
          objective: 'Scheduled.',
          status: 'scheduled',
          session_id: 's-rohan-next',
          suggested_duration_minutes: 45,
        },
        {
          key: 'focus:kubernetes',
          order: 3,
          title: 'Kubernetes for ML Engineer',
          objective: 'Deploy containerized inference pods with readiness checks.',
          status: 'suggested',
          suggested_duration_minutes: 45,
        },
      ],
      suggested_slots: [],
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    const planBtn = await screen.findByRole('button', { name: /Session Plan/i });
    expect(planBtn.className).toContain('btn-primary');
    expect(screen.getByRole('button', { name: /^Profile$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Message$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Progress Update/i })).not.toBeInTheDocument();

    await user.click(planBtn);

    expect(await screen.findByText(/Session Plan · Rohan Mehta/i)).toBeInTheDocument();
    expect(screen.queryByText('Skill Readiness & Gaps')).not.toBeInTheDocument();
    expect(screen.queryByText('Skill Breakdown (Current vs. Desired)')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Schedule next suggestion/i })).not.toBeInTheDocument();
    expect(screen.getByText('Kubernetes for ML Engineer', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel this session' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Schedule this session' })).toBeInTheDocument();

    const customBtn = screen.getByRole('button', { name: /Add Custom Session/i });
    await user.click(customBtn);
    expect(await screen.findByText('Schedule Mentorship Session')).toBeInTheDocument();
    expect((screen.getByPlaceholderText('Session topic *') as HTMLInputElement).value).toBe(
      'Kubernetes for ML Engineer',
    );
  });

  it('calibrates Session Plan modal from mentee transcript when opened via ?plan=', async () => {
    const record = analyzeTranscriptText(
      'Completed Python (S). Need to learn Docker containers and FastAPI.',
      { relationshipId: 'rel-rohan', studentName: 'Rohan Mehta', isNewMentee: true },
    );
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 'tr-m-1',
        relationship_id: 'rel-rohan',
        goal_title: 'Mentee Transcript Context',
        milestone: TRANSCRIPT_MILESTONE,
        notes: encodeTranscriptNotes(record),
        progress_percent: 0,
        task_completed: false,
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/dashboard/mentor/mentees?plan=rel-rohan']}>
        <MentorMentees />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Session Plan · Rohan Mehta/i)).toBeInTheDocument();
    expect(screen.getByText(/Custom Lesson Plan calibrated from transcript/i)).toBeInTheDocument();
    expect(screen.getAllByText('From Transcript').length).toBeGreaterThan(0);
    expect(screen.getByText(/Docker: Guided Deep-Dive/i)).toBeInTheDocument();
  });

  it('hides feedback logging on future sessions and restricts editing filled feedback to only the latest past session', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockImplementation(async (relId: string) => {
      if (relId === 'rel-rohan') {
        return [
          {
            id: 's-rohan-older',
            relationship_id: 'rel-rohan',
            topic: 'Older Concluded Session',
            scheduled_at: '2026-12-01T14:00:00Z',
            completed_at: '2026-12-01T15:00:00Z',
            duration_minutes: 45,
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            mentor_feedback: 'Initial baseline feedback.',
          },
          {
            id: 's-rohan-latest',
            relationship_id: 'rel-rohan',
            topic: 'Latest Concluded Session',
            scheduled_at: '2026-12-09T14:00:00Z',
            completed_at: '2026-12-09T15:00:00Z',
            duration_minutes: 45,
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            mentor_feedback: 'Most recent session feedback.',
          },
          {
            id: 's-rohan-future',
            relationship_id: 'rel-rohan',
            topic: 'Future Planned Session',
            scheduled_at: '2099-02-15T18:00:00Z',
            duration_minutes: 45,
            status: 'scheduled',
            mentor_confirmed: false,
            student_confirmed: false,
          },
        ];
      }
      return [];
    });

    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText('Latest Concluded Session')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Older Concluded Session').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Future Planned Session').length).toBeGreaterThan(0);

    // Only the latest past session (s-rohan-latest) gets an Edit Feedback button; older & future get none
    const editButtons = screen.getAllByRole('button', { name: /^Edit Feedback$/i });
    expect(editButtons).toHaveLength(1);
    expect(editButtons[0].closest('div')?.textContent).toContain('Latest Concluded Session');
    expect(screen.queryByRole('button', { name: /Fill Feedback/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Log Progress/i })).not.toBeInTheDocument();
  });

  it('lets mentor end an active mentorship from the Mentees page', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.spyOn(mentorshipsApi, 'closeMentorship').mockResolvedValue({ ok: true });

    render(
      <MemoryRouter>
        <MentorMentees />
      </MemoryRouter>,
    );

    const endBtn = await screen.findByRole('button', { name: /End Mentorship/i });
    await user.click(endBtn);

    await user.click(
      screen.getByRole('button', { name: /Completed planned mentorship goals/i }),
    );
    await user.click(screen.getByRole('button', { name: /Confirm End Mentorship/i }));

    await waitFor(() => {
      expect(closeSpy).toHaveBeenCalledWith(
        'rel-rohan',
        'Completed planned mentorship goals',
      );
    });
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MentorDashboard from './MentorDashboard';
import { mentorsApi } from '@/api/mentors';
import { mentorshipsApi } from '@/api/mentorships';
import { TRANSCRIPT_MILESTONE } from '@/utils/menteeTranscript';

const REL_ID = '22222222-2222-2222-2222-222222222222';

vi.mock('@/components/mentor/AllotmentInbox', () => ({
  default: () => <div data-testid="allotment-inbox" />,
}));

vi.mock('@/components/mentor/IncomingRequestsPanel', () => ({
  default: () => <div data-testid="incoming-requests" />,
}));

describe('MentorDashboard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'ML Engineer',
      company: 'Google',
      industry: 'Technology',
      years_experience: 5,
      skills: ['Python', 'Kubernetes'],
      specializations: ['MLOps'],
      available_slots: ['Mon 19:00', 'Wed 20:00'],
      is_available: true,
      max_mentees: 4,
    });
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([
      {
        id: 'req-1',
        student_id: 'stu-req',
        mentor_id: 'm1',
        problem_statement: 'Need MLOps guidance',
        status: 'submitted',
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessionMetrics').mockResolvedValue({
      metrics: {
        relationship_count: 1,
        total_sessions: 3,
        conducted_sessions: 2,
        scheduled_sessions: 1,
        attendance_rate: 100,
      },
      next_session: null,
    });
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: REL_ID, status: 'active', started_at: '2026-12-01T10:00:00Z' },
        student: {
          id: 'stu-1',
          display_name: 'Riya Sharma',
          email: 'riya@study.iitm.ac.in',
          program: 'BS in Data Science & Applications',
          academic_level: 'Degree Level',
          preferred_domains: ['MLOps', 'Cloud Infrastructure'],
          mentoring_needs: 'Prepare for ML Ops interviews',
        },
        session_summary: { total: 3, completed: 2 },
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 't1',
        relationship_id: REL_ID,
        goal_title: 'Containerize FastAPI inference service',
        milestone: 'Engineering',
        notes: 'Dec 21',
        progress_percent: 0,
        task_completed: false,
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSessionPlan').mockResolvedValue({
      relationship_id: REL_ID,
      total_sessions: 1,
      completed_sessions: 0,
      scheduled_sessions: 0,
      remaining_suggestions: 1,
      next_suggested: {
        order: 1,
        title: 'Bridge Kubernetes Gaps',
        status: 'suggested',
        suggested_duration_minutes: 60,
      },
      items: [],
    });
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: true,
      perspective: 'mentor',
      relationship_id: REL_ID,
      student_name: 'Riya Sharma',
      mentor_name: 'Mentor',
      target_role: 'ML Engineer',
      alignment_percent: 55,
      counts: {
        shared_core: 2,
        bridged: 0,
        in_progress: 1,
        target_gaps: 1,
        mentor_stack_total: 4,
      },
      rings: {
        shared_core: ['Python', 'SQL'],
        bridged: [],
        in_progress: ['Docker'],
        target_gaps: ['Kubernetes'],
      },
      axes: [
        { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.78 },
        { skill: 'Docker', tier: 'in_progress', target_score: 0.9, current_score: 0.42 },
        { skill: 'Kubernetes', tier: 'target_gaps', target_score: 0.95, current_score: 0.12 },
      ],
      next_topic: {
        title: 'Bridge Skill Gap: Kubernetes',
        focus_skill: 'Kubernetes',
        reason: 'Critical MLOps deployment topic.',
        suggested_duration_minutes: 45,
        agenda: ['Pod basics', 'Deployements', 'Health checks'],
      },
    });
  });

  it('renders allotted tasks, mentee selector, milestone arc, calendar, Guide button, and readable Skill Radar without session timer', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Allotted Tasks & Milestones')).toBeInTheDocument();
    expect(screen.getByText('Containerize FastAPI inference service')).toBeInTheDocument();
    expect(screen.getByText(/AI Suggested Next Topic: Bridge Kubernetes Gaps \(Suggested time: ~60m\)/)).toBeInTheDocument();
    expect(screen.getByText('Curriculum & Milestone Progress')).toBeInTheDocument();
    expect(screen.getByText('Mentee Skill Radar')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Schedule Calendar Preview' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open full calendar on mentorship page/i }),
    ).toHaveAttribute('href', '/dashboard/mentor/mentees#schedule-calendar');
    expect(screen.queryByText('Schedule & Availability Calendar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open MentorLink Guide/i })).toBeInTheDocument();
    expect(await screen.findByText('55% Aligned')).toBeInTheDocument();
    expect(screen.queryByText('Pop out')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show on dashboard/i })).toBeInTheDocument();
    expect(screen.getAllByText('Current Skill Set').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Desired Skill Set').length).toBeGreaterThan(0);
    expect(screen.getByTestId('allotment-inbox')).toBeInTheDocument();
    expect(screen.getByTestId('incoming-requests')).toBeInTheDocument();
    expect(screen.queryByText('My Allotted Mentees')).not.toBeInTheDocument();
    expect(screen.queryByText(/Session Timer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1-on-1 with/i)).not.toBeInTheDocument();

    const selectorRegion = screen.getByRole('region', { name: 'Select Mentee' });
    const kpiLabel = screen.getByText('Mentee Sessions');
    expect(
      selectorRegion.compareDocumentPosition(kpiLabel) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('2 of 3 with Riya')).toBeInTheDocument();
    expect(screen.getByText('planned')).toBeInTheDocument();
    expect(screen.getByText('completed')).toBeInTheDocument();

    await user.click(screen.getByText('Mentee Skill Radar'));
    expect(screen.getByText('Current Skill Set vs. Desired Skill Set')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close expanded radar' }));
  });

  it('allots a new task and marks an existing task complete via mentorshipsApi', async () => {
    const submitSpy = vi.spyOn(mentorshipsApi, 'submitProgressUpdate').mockResolvedValue({});
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    await screen.findByText('Containerize FastAPI inference service');
    const allotToggle = screen.getByRole('button', { name: /Allot Task/i });
    const toggleIcon = allotToggle.querySelector('svg');
    expect(toggleIcon?.getAttribute('class') || '').toContain('rotate-0');
    await user.click(allotToggle);
    expect(toggleIcon?.getAttribute('class') || '').toContain('rotate-45');
    expect(allotToggle).toHaveTextContent('Cancel');
    expect(screen.queryByLabelText('Target due date')).not.toBeInTheDocument();
    const domainSelect = screen.getByLabelText('Guidance domain') as HTMLSelectElement;
    expect(Array.from(domainSelect.options).map((o) => o.text)).toEqual([
      'MLOps',
      'Cloud Infrastructure',
      '+ Custom domain...',
    ]);

    await user.selectOptions(domainSelect, '__add_custom__');
    await user.type(screen.getByLabelText('Custom domain'), 'Distributed Tracing');
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    expect((screen.getByLabelText('Guidance domain') as HTMLSelectElement).value).toBe(
      'Distributed Tracing',
    );

    await user.type(screen.getByLabelText('Task title'), 'Add Prometheus metrics endpoint');
    await user.click(screen.getByRole('button', { name: /Confirm & Allot Task/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          goal_title: 'Add Prometheus metrics endpoint',
          milestone: 'Distributed Tracing',
          task_completed: false,
        }),
      );
    });

    await user.click(
      screen.getByRole('button', { name: /Mark Containerize FastAPI inference service complete/i }),
    );
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          goal_title: 'Containerize FastAPI inference service',
          task_completed: true,
          progress_percent: 100,
        }),
      );
    });
  });

  it('renders unpaired mentor guidance and Mentee Skill Radar safely when no mentees exist', async () => {
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: false,
      perspective: 'mentor',
      alignment_percent: 0,
      target_role: 'Incoming Mentees',
      axes: [
        { skill: 'System Design', tier: 'target_gaps', target_score: 0.9, current_score: 0.1 },
        { skill: 'FastAPI', tier: 'target_gaps', target_score: 0.85, current_score: 0.1 },
        { skill: 'SQL', tier: 'target_gaps', target_score: 0.8, current_score: 0.1 },
      ],
    });

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('No Active Mentees Allotted Yet')).toBeInTheDocument();
    expect(screen.getByText('Mentee Skill Radar')).toBeInTheDocument();
  });

  it('logs post-session progress, reschedules, and cancels a scheduled session on mentor dashboard', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-up-1',
        relationship_id: REL_ID,
        topic: 'Kubernetes Deployment Workshop',
        scheduled_at: '2026-12-21T14:00:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        mentor_confirmed: false,
        student_confirmed: false,
        meeting_link: 'https://meet.google.com/xyz-1234',
      },
    ]);
    const confirmSpy = vi.spyOn(mentorshipsApi, 'confirmAttendance').mockResolvedValue({});
    const logSpy = vi.spyOn(mentorshipsApi, 'logSession').mockResolvedValue({});
    const progressSpy = vi.spyOn(mentorshipsApi, 'submitProgressUpdate').mockResolvedValue({});
    const cancelSpy = vi.spyOn(mentorshipsApi, 'cancelSession').mockResolvedValue({
      id: 'sess-up-1',
      relationship_id: REL_ID,
      status: 'cancelled',
    });
    const createSpy = vi.spyOn(mentorshipsApi, 'createSession').mockResolvedValue({
      id: 'sess-new-2',
      relationship_id: REL_ID,
      topic: 'Kubernetes Deployment Workshop',
      scheduled_at: '2026-12-22T18:00:00Z',
      status: 'scheduled',
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    expect(
      (await screen.findAllByText('Kubernetes Deployment Workshop')).length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /Log Post-Session Progress/i }));

    expect(
      (screen.getByLabelText(/Session Date & Time \(Concluded\) \*/i) as HTMLInputElement).value,
    ).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

    // Required fields only (leaving optional point-wise Allotted Tasks blank)
    await user.type(
      screen.getByLabelText(/Qualitative Feedback \*/i),
      'Great grasp of cluster networking concepts.',
    );
    await user.click(screen.getByRole('button', { name: /Save Post-Session Log/i }));

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(
        'sess-up-1',
        expect.objectContaining({
          confirmed: true,
          feedback_notes: 'Great grasp of cluster networking concepts.',
        }),
      );
      expect(logSpy).toHaveBeenCalledWith(
        'sess-up-1',
        expect.objectContaining({
          topic_summary: 'Kubernetes Deployment Workshop',
          duration_minutes: 45,
          notes: 'Great grasp of cluster networking concepts.',
        }),
      );
      expect(progressSpy).not.toHaveBeenCalled();
    });

    // Re-open and add point-wise optional Allotted Tasks
    await user.click(screen.getByRole('button', { name: /Log Post-Session Progress/i }));
    await user.type(
      screen.getByLabelText(/Qualitative Feedback \*/i),
      'Follow-up metrics check.',
    );
    await user.type(screen.getByLabelText('Allotted task 1'), 'Add Prometheus metrics');
    await user.click(screen.getByRole('button', { name: /Add Task/i }));
    await user.type(screen.getByLabelText('Allotted task 2'), 'Load-test worker locally');
    await user.click(screen.getByRole('button', { name: /Save Post-Session Log/i }));

    await waitFor(() => {
      expect(logSpy).toHaveBeenCalledWith(
        'sess-up-1',
        expect.objectContaining({
          action_items: ['Add Prometheus metrics', 'Load-test worker locally'],
        }),
      );
      expect(progressSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({ goal_title: 'Add Prometheus metrics', task_completed: false }),
      );
      expect(progressSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({ goal_title: 'Load-test worker locally', task_completed: false }),
      );
    });

    await user.click(screen.getAllByRole('button', { name: /^Reschedule$/i })[0]);
    await user.click(screen.getByRole('button', { name: /Confirm Reschedule/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(
        'sess-up-1',
        expect.stringContaining('Rescheduled to'),
      );
      expect(createSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          topic: 'Kubernetes Deployment Workshop',
          duration_minutes: 45,
        }),
      );
    });

    await user.click(screen.getAllByRole('button', { name: /^Cancel$/i })[0]);
    await user.type(
      screen.getByPlaceholderText(/Share a quick note for your mentee/i),
      'Conflict with deployment window',
    );
    await user.click(screen.getByRole('button', { name: /^Cancel Session$/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('sess-up-1', 'Conflict with deployment window');
    });
  });

  it('hides incoming mentorship requests unless mentor has pending requests and free schedule, and caps mentees at 4', async () => {
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue(
      [1, 2, 3, 4, 5].map((n) => ({
        relationship: { id: `${n}2222222-2222-2222-2222-222222222222`, status: 'active' },
        student: {
          id: `stu-${n}`,
          display_name: `Mentee ${n}`,
          email: `m${n}@study.iitm.ac.in`,
          program: 'BS in Data Science & Applications',
          academic_level: 'Degree Level',
        },
        session_summary: { total: 1, completed: 1 },
      })),
    );

    const { unmount } = render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('4/4 Active')).toBeInTheDocument();
    expect(screen.getAllByText('Mentee 1').length).toBeGreaterThan(0);
    expect(screen.getByText('Mentee 4')).toBeInTheDocument();
    expect(screen.queryByText('Mentee 5')).not.toBeInTheDocument();
    expect(screen.queryByTestId('incoming-requests')).not.toBeInTheDocument();
    unmount();

    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: REL_ID, status: 'active' },
        student: {
          id: 'stu-1',
          display_name: 'Riya Sharma',
          email: 'riya@study.iitm.ac.in',
          program: 'BS in Data Science & Applications',
        },
        session_summary: { total: 1, completed: 1 },
      },
    ]);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'ML Engineer',
      company: 'Google',
      industry: 'Technology',
      years_experience: 5,
      skills: ['Python'],
      specializations: ['MLOps'],
      available_slots: [],
      is_available: true,
      max_mentees: 4,
    });

    const res2 = render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText('1/4 Active')).toBeInTheDocument();
    expect(screen.queryByTestId('incoming-requests')).not.toBeInTheDocument();
    res2.unmount();

    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'ML Engineer',
      company: 'Google',
      industry: 'Technology',
      years_experience: 5,
      skills: ['Python'],
      specializations: ['MLOps'],
      available_slots: ['Mon 19:00'],
      is_available: true,
      max_mentees: 4,
    });
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText('1/4 Active')).toBeInTheDocument();
    expect(screen.queryByTestId('incoming-requests')).not.toBeInTheDocument();
  });

  it('displays concluded and confirmed scheduled sessions for the selected mentee', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-done-1',
        relationship_id: REL_ID,
        topic: 'Model Serving Kickoff',
        scheduled_at: '2026-12-07T14:00:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Strong architecture breakdown and Kubernetes clarity.',
      },
      {
        id: 'sess-conf-1',
        relationship_id: REL_ID,
        topic: 'API Latency Benchmark',
        scheduled_at: '2026-12-10T16:00:00Z',
        duration_minutes: 30,
        status: 'scheduled',
        mentor_confirmed: true,
        student_confirmed: false,
      },
    ]);

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Concluded & Confirmed Sessions/i)).toBeInTheDocument();
    expect(screen.getByText('Model Serving Kickoff')).toBeInTheDocument();
    expect(screen.getByText('Concluded')).toBeInTheDocument();
    expect(screen.getByText('API Latency Benchmark')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Scheduled')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send Detailed Report/i })).toBeDisabled();
  });

  it('enables Send Detailed Report when all sessions are completed and sends report to student dashboard', async () => {
    const user = userEvent.setup();
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-1',
        relationship_id: REL_ID,
        topic: 'Docker & FastAPI Review',
        scheduled_at: '2026-12-05T14:00:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Great mastery of Docker and Kubernetes pipelines.',
      },
      {
        id: 'sess-2',
        relationship_id: REL_ID,
        topic: 'Kubernetes Scaling Mock',
        scheduled_at: '2026-12-09T14:00:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Ready for production MLOps interviews.',
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 't1',
        relationship_id: REL_ID,
        goal_title: 'Deploy Kubernetes worker health checks',
        milestone: 'MLOps',
        notes: 'Dec 8',
        progress_percent: 100,
        task_completed: true,
      },
    ]);
    const reportSpy = vi.spyOn(mentorshipsApi, 'createProgressReport').mockResolvedValue({});

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    const sendBtn = await screen.findByRole('button', { name: /Send Detailed Report/i });
    await waitFor(() => expect(sendBtn).toBeEnabled());

    await user.click(sendBtn);
    expect(await screen.findByText(/Mentorship Growth Report · Riya Sharma/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Initial Skill Set/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Final Skill Set/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Great mastery of Docker and Kubernetes pipelines/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Deploy Kubernetes worker health checks/i).length).toBeGreaterThan(0);

    // Mentor can make final edits before sending (skill %, optional feedback remark, headline)
    const kubeInput = screen.getByLabelText('Final percentage for Kubernetes');
    await user.clear(kubeInput);
    await user.type(kubeInput, '88');
    await user.type(
      screen.getByLabelText(/Add Optional Final Feedback Remark/i),
      'Confident leading production rollouts.',
    );
    const headlineInput = screen.getByLabelText(/Report Headline/i);
    await user.clear(headlineInput);
    await user.type(headlineInput, 'Final Milestone Review');

    await user.click(screen.getByRole('button', { name: /Send Report to Student Dashboard/i }));
    await waitFor(() => {
      expect(reportSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          goal_title: 'Final Milestone Review',
          milestone: 'MENTORSHIP_FINAL_REPORT',
          recommendation: expect.stringContaining('"Confident leading production rollouts."'),
        }),
      );
      expect(reportSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          recommendation: expect.stringContaining('["Kubernetes",10,88,95'),
        }),
      );
    });
  });

  it('shows highlighted transcript CTA and schedule-chat suggestion for a newly allotted mentee', async () => {
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: REL_ID, status: 'active', started_at: '2026-12-15T08:00:00Z' },
        student: {
          id: 'stu-fresh',
          display_name: 'Aditi Rao',
          email: 'aditi@study.iitm.ac.in',
          program: 'BS in Data Science & Applications',
          academic_level: 'Degree Level',
          preferred_domains: ['MLOps', 'Backend'],
        },
        session_summary: { total: 0, completed: 0 },
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([]);
    const submitSpy = vi.spyOn(mentorshipsApi, 'submitProgressUpdate').mockResolvedValue({});

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    const setupRegion = await screen.findByRole('region', {
      name: 'Newly Allotted Mentee Setup',
    });
    expect(setupRegion).toHaveTextContent('Newly Allotted Mentee');
    expect(setupRegion).toHaveTextContent(/chat with Aditi to schedule a meeting/i);

    const chatLink = screen.getByRole('link', { name: /Chat to Schedule Meeting/i });
    expect(chatLink).toHaveAttribute(
      'href',
      expect.stringContaining(`/dashboard/mentor/messages?mentee=${REL_ID}`),
    );
    expect(screen.getByRole('link', { name: /Custom Lesson Plan/i })).toHaveAttribute(
      'href',
      `/dashboard/mentor/mentees?plan=${REL_ID}`,
    );

    // Highlighted Add Transcript button on Mentor Dashboard opens modal and syncs transcript
    await user.click(screen.getAllByRole('button', { name: /^Add Transcript$/i })[0]);
    const input = await screen.findByLabelText(/Transcript Text or File Upload/i);
    await user.type(
      input,
      'Completed Python (S). Struggling with Docker containers and FastAPI deployment.',
    );
    await user.click(screen.getByRole('button', { name: /Save & Analyze Transcript/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({
          milestone: TRANSCRIPT_MILESTONE,
          task_completed: false,
        }),
      );
    });
  });

  it('keeps Add Transcript button only inside Mentee Skill Radar for not-so-fresh mentees to suggest milestones', async () => {
    const submitSpy = vi.spyOn(mentorshipsApi, 'submitProgressUpdate').mockResolvedValue({});
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <MentorDashboard />
      </MemoryRouter>,
    );

    await screen.findByText('Mentee Skill Radar');
    expect(
      screen.queryByRole('region', { name: 'Newly Allotted Mentee Setup' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Chat to Schedule Meeting/i })).not.toBeInTheDocument();

    const addTranscriptButtons = screen.getAllByRole('button', { name: /^Add Transcript$/i });
    expect(addTranscriptButtons).toHaveLength(1);
    expect(addTranscriptButtons[0].closest('.tracker-card')).not.toBeNull();

    await user.click(addTranscriptButtons[0]);
    const input = await screen.findByLabelText(/Transcript Text or File Upload/i);
    await user.type(
      input,
      'Reviewed session notes: need focused practice in Kubernetes pods and Prometheus alerts.',
    );
    await user.click(screen.getByRole('button', { name: /Save & Analyze Transcript/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({ milestone: TRANSCRIPT_MILESTONE }),
      );
    });

    await user.click(screen.getByRole('button', { name: /^Close transcript modal$/i }));
    expect(await screen.findByText(/Next Milestone Idea:/i)).toBeInTheDocument();
  });
});

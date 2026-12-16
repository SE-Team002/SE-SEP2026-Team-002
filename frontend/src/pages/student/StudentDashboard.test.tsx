import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudentDashboard from './StudentDashboard';
import { mentorshipsApi } from '@/api/mentorships';
import { notificationsApi } from '@/api/notifications';
import { studentsApi } from '@/api/students';
import { ARTIFACT_PIN_MILESTONE, SYNC_PULSE_MILESTONE } from '@/utils/syncBriefArtifacts';

const REL_ID = '11111111-1111-1111-1111-111111111111';

describe('StudentDashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    vi.spyOn(notificationsApi, 'list').mockResolvedValue({
      notifications: [],
      unread_count: 0,
      email_notifications: true,
    });
    vi.spyOn(notificationsApi, 'markRead').mockResolvedValue(undefined);
    vi.spyOn(studentsApi, 'getMeProfile').mockResolvedValue({
      skills: ['Python'],
      career_interests: ['Backend Systems'],
      target_roles: ['Backend Engineer'],
      target_industries: [],
      preferred_domains: [],
      preferred_slots: ['Mon 19:00', 'Wed 20:00'],
      seeking_mentor: true,
    });
    vi.spyOn(mentorshipsApi, 'getSessionMetrics').mockResolvedValue({
      metrics: {
        relationship_count: 1,
        total_sessions: 4,
        conducted_sessions: 3,
        scheduled_sessions: 1,
        attendance_rate: 100,
      },
      next_session: {
        id: 'sess-next',
        relationship_id: REL_ID,
        topic: 'Distributed Cache Tradeoffs',
        scheduled_at: '2026-12-20T18:00:00Z',
        status: 'scheduled',
        meeting_link: 'https://meet.google.com/abc-defg-hij',
      },
    });
    vi.spyOn(studentsApi, 'getMeMentorship').mockResolvedValue({
      relationship: { id: REL_ID, career_goal: 'Ship reliable backend systems' },
      mentor: {
        display_name: 'Vikram Rao',
        current_role: 'Staff Engineer',
        company: 'Google',
        skills: ['System Design', 'Go', 'Distributed Systems'],
      },
      sessions: [],
      pendingAllotment: null,
      pendingMentor: null,
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 'p1',
        relationship_id: REL_ID,
        goal_title: 'Design Redis Cache Layer',
        milestone: 'Architecture',
        notes: 'Dec 22',
        progress_percent: 100,
        task_completed: true,
      },
      {
        id: 'p2',
        relationship_id: REL_ID,
        goal_title: 'Mock System Design Round',
        milestone: 'Interview Prep',
        notes: 'Dec 26',
        progress_percent: 0,
        task_completed: false,
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-confirm',
        relationship_id: REL_ID,
        topic: 'Architecture Kickoff',
        scheduled_at: '2026-12-10T18:00:00Z',
        status: 'scheduled',
        mentor_confirmed: true,
        student_confirmed: false,
      },
      {
        id: 'sess-next',
        relationship_id: REL_ID,
        topic: 'Distributed Cache Tradeoffs',
        scheduled_at: '2026-12-20T18:00:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        mentor_confirmed: false,
        student_confirmed: false,
        meeting_link: 'https://meet.google.com/abc-defg-hij',
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessionPlan').mockResolvedValue({
      relationship_id: REL_ID,
      total_sessions: 2,
      completed_sessions: 1,
      scheduled_sessions: 0,
      remaining_suggestions: 1,
      next_suggested: {
        order: 2,
        title: 'System Design for Backend Engineer',
        status: 'suggested',
        suggested_duration_minutes: 45,
      },
      items: [],
    });
    vi.spyOn(mentorshipsApi, 'getProgressReports').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: true,
      perspective: 'student',
      relationship_id: REL_ID,
      student_name: 'Asha',
      mentor_name: 'Vikram Rao',
      target_role: 'Backend Engineer',
      alignment_percent: 62,
      counts: {
        shared_core: 1,
        bridged: 1,
        in_progress: 1,
        target_gaps: 1,
        mentor_stack_total: 4,
      },
      rings: {
        shared_core: ['Python'],
        bridged: ['SQL'],
        in_progress: ['FastAPI'],
        target_gaps: ['System Design'],
      },
      axes: [
        { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.8 },
        { skill: 'SQL', tier: 'bridged', target_score: 0.85, current_score: 0.7 },
        { skill: 'FastAPI', tier: 'in_progress', target_score: 0.9, current_score: 0.45 },
        { skill: 'System Design', tier: 'target_gaps', target_score: 0.95, current_score: 0.15 },
      ],
      next_topic: {
        title: 'Bridge Skill Gap: System Design',
        focus_skill: 'System Design',
        reason: 'High-priority Backend Engineer skill held by Vikram Rao.',
        suggested_duration_minutes: 45,
        agenda: ['Review basics', 'Walk through sharding', 'Set deliverable'],
      },
    });
  });

  it('renders allotted tasks, session metrics, calendar, and Guide button without Skill Radar or timer widget', async () => {
    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Design Redis Cache Layer')).toBeInTheDocument();
    expect(screen.getByText('Mock System Design Round')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 Tasks Done')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Schedule Calendar Preview' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open full calendar on mentorship page/i }),
    ).toHaveAttribute('href', '/dashboard/student/mentorship#schedule-calendar');
    expect(screen.queryByText('Schedule & Availability Calendar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open MentorLink Spark/i })).toBeInTheDocument();
    expect(await screen.findByText(/Topic:\s*Distributed Cache Tradeoffs/i)).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('04')).toBeInTheDocument();
    expect(screen.getByText('03')).toBeInTheDocument();

    expect(screen.queryByText(/Skill Radar/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Skill-Bridge/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Session Timer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Study \/ Session Timer/i)).not.toBeInTheDocument();
  });

  it('shows the skill bridge on the dashboard only after the mentor shares it', async () => {
    vi.spyOn(studentsApi, 'getMeMentorship').mockResolvedValue({
      relationship: {
        id: REL_ID,
        career_goal: 'Ship reliable backend systems',
        skill_bridge_shared: true,
      },
      mentor: {
        display_name: 'Vikram Rao',
        current_role: 'Staff Engineer',
        company: 'Google',
        skills: ['System Design', 'Go', 'Distributed Systems'],
      },
      sessions: [],
      pendingAllotment: null,
      pendingMentor: null,
    });

    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Skill Radar')).toBeInTheDocument();
  });

  it('inspects scheduled meetings on the calendar and confirms pending attendance modal', async () => {
    const confirmSpy = vi
      .spyOn(mentorshipsApi, 'confirmAttendance')
      .mockResolvedValue({});
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    await screen.findByRole('region', { name: 'Schedule Calendar Preview' });
    await user.click(screen.getByRole('button', { name: /Dec 20/i }));
    expect(await screen.findByText(/1 meeting \(Distributed Cache Tradeoffs\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Dec 21/i }));
    expect(await screen.findByText(/No sessions scheduled/)).toBeInTheDocument();
    expect(screen.queryByText(/Mon 19:00/)).not.toBeInTheDocument();

    const openAttendBtn = await screen.findByRole('button', { name: 'Confirm Attendance' });
    await user.click(openAttendBtn);
    expect(screen.getByText(/Confirm Attendance & Date/i)).toBeInTheDocument();

    const submitButtons = screen.getAllByRole('button', { name: /Confirm Attendance/i });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(
        'sess-confirm',
        expect.objectContaining({ confirmed: true }),
      );
    });
  });

  it('displays received detailed mentorship report on student dashboard with initial vs final skill radar, feedbacks, and tasks', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-1',
        relationship_id: REL_ID,
        topic: 'System Design Tradeoffs',
        scheduled_at: '2026-12-08T18:00:00Z',
        completed_at: '2026-12-08T18:45:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Built strong partitioning mental models during this session.',
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgressReports').mockResolvedValue([
      {
        id: 'rep-final',
        relationship_id: REL_ID,
        goal_title: 'Final Mentorship Outcome Report',
        milestone: 'MENTORSHIP_FINAL_REPORT',
        overall_progress: 'excellent',
        goals_achieved: 'Completed all sessions and leveled up from 30% to 82%.',
        recommendation:
          'Practice timed architecture mock rounds.\n\n[SKILL_SNAPSHOT_V1]{"i":30,"f":82,"t":1,"c":1,"a":[["Python",70,90,90,"shared_core"],["FastAPI",10,78,90,"bridged"],["System Design",10,76,95,"bridged"]]}[/SKILL_SNAPSHOT_V1]',
        created_at: '2026-12-14T18:00:00Z',
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Initial vs\. Final Skill Growth Summary/i)).toBeInTheDocument();
    expect(screen.getByText(/Initial Skill Set: 30%/i)).toBeInTheDocument();
    expect(screen.getByText(/Final Skill Set: 82%/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /View Detailed Report/i }));

    expect(await screen.findByText(/Skill Radar \(Initial vs\. Final\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Built strong partitioning mental models during this session/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Practice timed architecture mock rounds/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Design Redis Cache Layer/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Mock System Design Round/i).length).toBeGreaterThan(0);
  });

  it('opens Notion-style subpage overview when clicking an allotted task or feedbacks without navigating away', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-fb-1',
        relationship_id: REL_ID,
        topic: 'System Architecture Review',
        scheduled_at: '2026-12-08T18:00:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Strong latency breakdown and Redis eviction policy reasoning.',
        action_items: ['Benchmark p99 under 5k RPS'],
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    const taskBtn = (await screen.findByText('Design Redis Cache Layer')).closest('button');
    expect(taskBtn).not.toBeNull();
    await user.click(taskBtn!);

    expect(
      await screen.findByRole('heading', { name: /Allotted Tasks & Milestones/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Subpage breadcrumb' })).toHaveTextContent(
      /Student Dashboard.*Allotted Tasks/i,
    );
    expect(screen.getByText('1 completed · 1 pending (2 total)')).toBeInTheDocument();

    // Switch to Feedbacks subpage tab
    const subpageDialog = screen.getByRole('dialog');
    await user.click(within(subpageDialog).getByRole('button', { name: /Feedbacks \(1\)/i }));
    expect(
      await screen.findByRole('heading', { name: /Session Feedbacks & Notes/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Strong latency breakdown and Redis eviction policy reasoning.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Benchmark p99 under 5k RPS')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Close subpage/i }));
    await user.click(screen.getByRole('button', { name: /Latest Feedback/i }));
    expect(
      await screen.findByRole('heading', { name: /Session Feedbacks & Notes/i }),
    ).toBeInTheDocument();
  });

  it('notifies student of cancelled and rescheduled sessions and lets them dismiss alerts', async () => {
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-cancelled',
        relationship_id: REL_ID,
        topic: 'API Load Testing',
        scheduled_at: '2026-12-19T15:00:00Z',
        duration_minutes: 45,
        status: 'cancelled',
        notes: 'Cancelled by mentor: Sick leave',
      },
      {
        id: 'sess-resched-old',
        relationship_id: REL_ID,
        topic: 'Docker Optimization',
        scheduled_at: '2026-12-21T16:00:00Z',
        duration_minutes: 45,
        status: 'cancelled',
        notes: 'Rescheduled to Dec 18 (preponed)',
      },
      {
        id: 'sess-resched-new',
        relationship_id: REL_ID,
        topic: 'Docker Optimization',
        scheduled_at: '2026-12-18T11:00:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        notes: 'Rescheduled note: preponed',
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    const updatesRegion = await screen.findByRole('region', {
      name: 'Session Updates & Notifications',
    });
    expect(within(updatesRegion).getByText('Session Cancelled')).toBeInTheDocument();
    expect(within(updatesRegion).getByText(/API Load Testing.*Sick leave/i)).toBeInTheDocument();
    expect(within(updatesRegion).getByText('Session Rescheduled')).toBeInTheDocument();
    expect(within(updatesRegion).getByText(/Docker Optimization/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Dismiss Session Cancelled/i }));
    expect(within(updatesRegion).queryByText('Session Cancelled')).not.toBeInTheDocument();
    expect(within(updatesRegion).getByText('Session Rescheduled')).toBeInTheDocument();
  });

  it('shows Join Session button only starting 2 days before the session (or when preponed within 2 days)', async () => {
    const farFutureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const withinTwoDaysIso = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();

    vi.spyOn(mentorshipsApi, 'getSessionMetrics').mockResolvedValue({
      metrics: {
        relationship_count: 1,
        total_sessions: 1,
        conducted_sessions: 0,
        scheduled_sessions: 1,
        attendance_rate: 0,
      },
      next_session: {
        id: 'sess-far',
        relationship_id: REL_ID,
        topic: 'Far Future Sync',
        scheduled_at: farFutureIso,
        status: 'scheduled',
        meeting_link: 'https://meet.google.com/far-future',
      },
    });
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-far',
        relationship_id: REL_ID,
        topic: 'Far Future Sync',
        scheduled_at: farFutureIso,
        duration_minutes: 45,
        status: 'scheduled',
        meeting_link: 'https://meet.google.com/far-future',
      },
    ]);

    const firstRender = render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Topic:\s*Far Future Sync/i)).toBeInTheDocument();
    expect(screen.getByText(/Join Session opens 2 days before the session/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Join Session/i })).not.toBeInTheDocument();
    firstRender.unmount();

    // Mentor prepones session to within 2 days -> Join Session becomes visible immediately
    vi.spyOn(mentorshipsApi, 'getSessionMetrics').mockResolvedValue({
      metrics: {
        relationship_count: 1,
        total_sessions: 1,
        conducted_sessions: 0,
        scheduled_sessions: 1,
        attendance_rate: 0,
      },
      next_session: {
        id: 'sess-soon',
        relationship_id: REL_ID,
        topic: 'Preponed Sync',
        scheduled_at: withinTwoDaysIso,
        status: 'scheduled',
        meeting_link: 'https://meet.google.com/preponed-sync',
      },
    });
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-soon',
        relationship_id: REL_ID,
        topic: 'Preponed Sync',
        scheduled_at: withinTwoDaysIso,
        duration_minutes: 45,
        status: 'scheduled',
        meeting_link: 'https://meet.google.com/preponed-sync',
      },
    ]);

    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    const joinLink = await screen.findByRole('link', { name: /Join Session/i });
    expect(joinLink).toHaveAttribute('href', 'https://meet.google.com/preponed-sync');
  });

  it('removes redundant View All and Next Check-in controls and opens full mentor profile modal on click', async () => {
    const user = userEvent.setup();

    vi.spyOn(studentsApi, 'getMeMentorship').mockResolvedValue({
      relationship: { id: REL_ID, status: 'active' },
      mentor: {
        id: 'mentor-vikram',
        display_name: 'Dr. Vikram Rao',
        email: 'vikram@alumni.iitm.ac.in',
        category: 'alumni',
        degree_track: 'B.S. Data Science',
        graduation_year: 2021,
        current_role: 'Staff ML Engineer',
        company: 'ScaleCloud',
        industry: 'FinTech',
        years_experience: 6,
        skills: ['Python', 'FastAPI'],
        specializations: ['System Design', 'Distributed Caching'],
        bio: 'Staff engineer mentoring IITM BS students on backend scale.',
        linkedin_url: 'https://linkedin.com/in/vikram-rao',
        github_url: 'https://github.com/vikram-rao',
        preferred_communication: 'video_call',
        is_verified: true,
        available_slots: ['Tue 19:00', 'Thu 20:00'],
      },
      sessions: [
        {
          id: 'sess-next',
          relationship_id: REL_ID,
          topic: 'Caching Deep Dive',
          scheduled_at: '2026-12-20T13:30:00Z',
          status: 'scheduled',
        },
      ],
      pendingAllotment: null,
      pendingMentor: null,
    });

    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    const profileTrigger = await screen.findByRole('button', {
      name: /View Dr\. Vikram Rao profile/i,
    });

    expect(screen.queryByRole('button', { name: /View All/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Next Check-in:/i)).not.toBeInTheDocument();

    await user.click(profileTrigger);

    const profileDialog = screen.getByRole('dialog', { name: /Dr\. Vikram Rao/i });
    expect(profileDialog).toBeInTheDocument();
    expect(within(profileDialog).getByText('Class of 2021')).toBeInTheDocument();
    expect(within(profileDialog).getByText('B.S. Data Science')).toBeInTheDocument();
    expect(within(profileDialog).getByText('FinTech')).toBeInTheDocument();
    expect(within(profileDialog).getByText('6 years')).toBeInTheDocument();
    expect(within(profileDialog).getByText('System Design')).toBeInTheDocument();
    expect(within(profileDialog).getByText('Distributed Caching')).toBeInTheDocument();
    expect(within(profileDialog).getByText('FastAPI')).toBeInTheDocument();
    expect(within(profileDialog).getByText('Tue 19:00')).toBeInTheDocument();
    expect(
      within(profileDialog).getByText(
        'Staff engineer mentoring IITM BS students on backend scale.',
      ),
    ).toBeInTheDocument();

    const githubLink = within(profileDialog).getByRole('link', { name: /GitHub/i });
    expect(githubLink).toHaveAttribute('href', 'https://github.com/vikram-rao');
    const linkedinLink = within(profileDialog).getByRole('link', { name: /LinkedIn/i });
    expect(linkedinLink).toHaveAttribute('href', 'https://linkedin.com/in/vikram-rao');

    await user.click(within(profileDialog).getByRole('button', { name: /Close mentor profile/i }));
    expect(screen.queryByRole('dialog', { name: /Dr\. Vikram Rao/i })).not.toBeInTheDocument();
  });

  it('replaces Task Progress arc with inline completion bar and degree-tailored Pre-Call Brief & Artifact Vault', async () => {
    const user = userEvent.setup();
    vi.spyOn(studentsApi, 'getMeProfile').mockResolvedValue({
      program: 'BS in Electronic Systems',
      academic_level: 'Degree',
      skills: ['Verilog'],
      career_interests: ['Embedded Systems'],
      target_roles: ['Firmware Engineer'],
      target_industries: ['Semiconductors'],
      preferred_domains: ['VLSI & Chip Design'],
      preferred_slots: [],
      seeking_mentor: false,
    });
    const submitSpy = vi.spyOn(mentorshipsApi, 'submitProgressUpdate').mockResolvedValue({});

    render(
      <MemoryRouter>
        <StudentDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Electronic Systems')).toBeInTheDocument();
    expect(screen.queryByText('Task Progress')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Task completion progress' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stuck' }));
    await user.click(screen.getByRole('button', { name: 'Check circuit design' }));
    await user.click(screen.getByRole('button', { name: /Send Update/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({ milestone: SYNC_PULSE_MILESTONE }),
      );
    });

    await user.click(screen.getByRole('tab', { name: /Work & Guides/i }));
    await user.click(screen.getByRole('button', { name: /Share Project \/ Link/i }));
    expect(screen.getByRole('option', { name: 'Circuit / PCB Design' })).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/Title \(e\.g\./i),
      'STM32 Carrier Board v1',
    );
    await user.type(
      screen.getByPlaceholderText(/Google Drive \/ KiCad/i),
      'https://github.com/student/stm32-board',
    );
    await user.click(screen.getByRole('button', { name: /^Share Link$/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        REL_ID,
        expect.objectContaining({ milestone: ARTIFACT_PIN_MILESTONE }),
      );
    });
  });
});

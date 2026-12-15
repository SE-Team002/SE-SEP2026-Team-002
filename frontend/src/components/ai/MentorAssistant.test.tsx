import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MentorAssistant from './MentorAssistant';
import { mentorsApi } from '@/api/mentors';
import { mentorshipsApi } from '@/api/mentorships';
import { studentsApi } from '@/api/students';
import { analyzeTranscriptText, encodeTranscriptNotes, TRANSCRIPT_MILESTONE } from '@/utils/menteeTranscript';

const authState = {
  user: { id: 'u1', name: 'Asha', email: 'asha@study.iitm.ac.in', role: 'student', createdAt: '' },
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => authState,
  useOptionalAuth: () => authState,
}));

describe('MentorAssistant (Guide button)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    authState.user = {
      id: 'u1',
      name: 'Asha',
      email: 'asha@study.iitm.ac.in',
      role: 'student',
      createdAt: '',
    };
  });

  it('shows the Guide button and opens the student mentor-matching drawer', async () => {
    vi.spyOn(studentsApi, 'getMeProfile').mockResolvedValue({
      skills: ['Python'],
      career_interests: ['Machine Learning'],
      target_roles: ['ML Engineer'],
      target_industries: [],
      preferred_domains: [],
      preferred_slots: [],
      seeking_mentor: true,
    });
    vi.spyOn(studentsApi, 'getMeSuggestedMentors').mockResolvedValue([
      {
        id: 'mentor-1',
        display_name: 'Dr. Meera Nair',
        email: 'meera@alumni.iitm.ac.in',
        current_role: 'ML Lead',
        company: 'DeepMind',
        skills: ['Python', 'PyTorch'],
        specializations: ['Machine Learning'],
        is_available: true,
        is_verified: true,
        max_mentees: 3,
        active_mentee_count: 1,
        available_slots: ['Mon 19:00'],
        available_slots_count: 1,
        remaining_request_slots: 2,
        is_inbox_frozen: false,
        is_open: true,
        shared_skills: ['Python'],
        shared_skill_count: 1,
        cosine_similarity: 0.9,
        match_score: 90,
        match_percent: 90,
        match_breakdown: {
          skills_overlap: 1,
          slot_overlap: 1,
          goal_overlap: 1,
          cosine_similarity: 0.9,
        },
        has_open_request: false,
      },
    ]);
    vi.spyOn(studentsApi, 'browseMentors').mockResolvedValue({ mentors: [], pagination: {} });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant />
      </MemoryRouter>,
    );

    const guideBtn = screen.getByRole('button', { name: /Guide/i });
    expect(guideBtn).toBeInTheDocument();
    expect(screen.queryByText('Find a Mentor')).not.toBeInTheDocument();

    await user.click(guideBtn);
    expect(screen.getByRole('heading', { name: 'Guide' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Who fits my goal?' }));
    expect(await screen.findByText('Dr. Meera Nair')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Request this mentor/i })).toBeInTheDocument();
  });

  it('adapts the Guide drawer for mentor users', async () => {
    authState.user.role = 'mentor';
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: 'rel-1', status: 'active' },
        student: { id: 's1', display_name: 'Kabir Verma', email: 'kabir@study.iitm.ac.in' },
      },
    ]);
    vi.spyOn(mentorsApi, 'getAllotments').mockResolvedValue([]);
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Guide/i }));
    await user.click(screen.getByRole('button', { name: 'Who are my mentees?' }));
    expect(await screen.findByText(/Kabir Verma/)).toBeInTheDocument();
  });

  it('includes the AI-suggested session duration when answering Skill-Bridge or attendance questions', async () => {
    authState.user.role = 'mentor';
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: true,
      next_topic: {
        title: 'Bridge Skill Gap: FastAPI',
        suggested_duration_minutes: 60,
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Guide/i }));
    await user.click(screen.getByRole('button', { name: 'How does attendance work?' }));
    expect(await screen.findByText(/Bridge Skill Gap: FastAPI.*~60m/)).toBeInTheDocument();
  });

  it('uses uploaded transcript to generate a custom lesson plan and schedule recommendation in Guide chat', async () => {
    authState.user.role = 'mentor';
    const record = analyzeTranscriptText(
      'Completed Python (S). Need practice in Docker deployment and Kubernetes pods.',
      { relationshipId: 'rel-fresh', studentName: 'Aditi Rao', isNewMentee: true },
    );
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: 'rel-fresh', status: 'active' },
        student: { id: 'stu-1', display_name: 'Aditi Rao', email: 'aditi@study.iitm.ac.in' },
        session_summary: { total: 0, completed: 0 },
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 'tr-guide-1',
        relationship_id: 'rel-fresh',
        goal_title: 'Mentee Transcript Context',
        milestone: TRANSCRIPT_MILESTONE,
        notes: encodeTranscriptNotes(record),
        progress_percent: 0,
        task_completed: false,
      },
    ]);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant role="mentor" activeMenteeId="rel-fresh" />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Guide/i }));
    await user.click(screen.getByRole('button', { name: 'Custom plan from transcript' }));

    expect(await screen.findByText(/Transcript plan for Aditi Rao/i)).toBeInTheDocument();
    expect(screen.getByText(/Custom Lesson Plan:.*Kickoff & Custom Roadmap/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chat with Aditi to Schedule/i })).toBeInTheDocument();
  });
});

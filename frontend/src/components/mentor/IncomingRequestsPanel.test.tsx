import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import IncomingRequestsPanel from './IncomingRequestsPanel';
import { mentorsApi } from '@/api/mentors';

describe('IncomingRequestsPanel (compact dashboard behavior)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('hides compact panel when there are zero pending requests', async () => {
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([]);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'Engineer',
      company: 'Acme',
      industry: 'Technology',
      years_experience: 4,
      skills: ['Python'],
      specializations: ['System Design'],
      available_slots: ['Mon 19:00'],
      is_available: true,
      max_mentees: 4,
      active_mentee_count: 1,
    });

    const { container } = render(<IncomingRequestsPanel compact />);
    await waitFor(() => {
      expect(mentorsApi.getMeRequests).toHaveBeenCalled();
    });
    expect(container.firstChild).toBeNull();
  });

  it('hides compact panel when mentor is at max capacity (4) or has no free slots', async () => {
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([
      {
        id: 'req-1',
        student_id: 'stu-1',
        mentor_id: 'm1',
        problem_statement: 'Looking for architecture mentorship',
        status: 'submitted',
        student: { id: 'stu-1', display_name: 'Aarav', email: 'aarav@study.iitm.ac.in' },
      },
    ]);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'Engineer',
      company: 'Acme',
      industry: 'Technology',
      years_experience: 4,
      skills: ['Python'],
      specializations: ['System Design'],
      available_slots: ['Mon 19:00'],
      is_available: true,
      max_mentees: 4,
      active_mentee_count: 4,
    });

    const { container } = render(<IncomingRequestsPanel compact />);
    await waitFor(() => {
      expect(mentorsApi.getMeProfile).toHaveBeenCalled();
    });
    expect(container.firstChild).toBeNull();
  });

  it('renders compact panel when mentor has a submitted request and free schedule', async () => {
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([
      {
        id: 'req-1',
        student_id: 'stu-1',
        mentor_id: 'm1',
        problem_statement: 'Looking for architecture mentorship',
        status: 'submitted',
        student: { id: 'stu-1', display_name: 'Aarav', email: 'aarav@study.iitm.ac.in' },
      },
    ]);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'Engineer',
      company: 'Acme',
      industry: 'Technology',
      years_experience: 4,
      skills: ['Python'],
      specializations: ['System Design'],
      available_slots: ['Mon 19:00'],
      is_available: true,
      max_mentees: 4,
      active_mentee_count: 2,
    });

    render(<IncomingRequestsPanel compact />);
    expect(await screen.findByText('Incoming mentorship requests')).toBeInTheDocument();
    expect(screen.getByText('Aarav')).toBeInTheDocument();
  });

  it('hides preferred slots when clicking View profile on a mentorship request', async () => {
    const userEvent = (await import('@testing-library/user-event')).default.setup();
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute('open', '');
      };
    }
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([
      {
        id: 'req-2',
        student_id: 'stu-2',
        mentor_id: 'm1',
        problem_statement: 'Need system design coaching',
        status: 'submitted',
        student: {
          id: 'stu-2',
          display_name: 'Diya Patel',
          email: 'diya@study.iitm.ac.in',
          preferred_slots: ['Weekday evenings', 'Sun 10:00'],
          skills: ['Python'],
        },
      },
    ]);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      current_role: 'Engineer',
      company: 'Acme',
      industry: 'Technology',
      years_experience: 4,
      skills: ['Python'],
      specializations: ['System Design'],
      available_slots: ['Mon 19:00'],
      is_available: true,
      max_mentees: 4,
      active_mentee_count: 1,
    });

    render(<IncomingRequestsPanel />);
    const viewBtn = await screen.findByRole('button', { name: /View profile/i });
    await userEvent.click(viewBtn);

    expect(screen.getByText('diya@study.iitm.ac.in')).toBeInTheDocument();
    expect(screen.queryByText('Preferred slots')).not.toBeInTheDocument();
    expect(screen.queryByText('Weekday evenings')).not.toBeInTheDocument();
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MentorProfilePage from './MentorProfilePage';
import { mentorsApi } from '@/api/mentors';

describe('MentorProfilePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue({
      category: 'bs_alumni',
      degree_track: 'BS in Data Science & Applications',
      graduation_year: 2021,
      current_role: 'ML Engineer',
      company: 'Google',
      industry: 'Technology',
      years_experience: 5,
      max_mentees: 2,
      active_mentee_count: 1,
      is_available: true,
      skills: ['System Design', 'Python'],
      specializations: ['Interview Prep'],
      available_slots: ['Mon 19:00', 'Wed 19:00'],
      preferred_communication: 'both',
      bio: 'Guiding ML projects.',
      linkedin_url: 'https://linkedin.com/in/mentor',
      is_verified: true,
    });
  });

  it('loads schedule/capacity defaults first and lets mentor easily adjust slot timings, student limit, and browse sections', async () => {
    const updateSpy = vi.spyOn(mentorsApi, 'updateMeProfile').mockResolvedValue({
      current_role: 'ML Engineer',
      company: 'Google',
      industry: 'Technology',
      years_experience: 5,
      max_mentees: 3,
      active_mentee_count: 1,
      is_available: true,
      skills: ['System Design', 'Python', 'Production ML'],
      specializations: ['Interview Prep'],
      available_slots: ['Mon 19:00', 'Wed 19:00', 'Mon 21:00', 'Wed 21:00'],
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorProfilePage />
      </MemoryRouter>,
    );

    // Default section is Schedule & Capacity with easy student count + slot controls
    expect(await screen.findByText('Weekly Slot Timings & Student Capacity')).toBeInTheDocument();
    expect(screen.getByText(/Capacity: 1\/2 students/i)).toBeInTheDocument();

    // Smooth matching slider turns future matches off and on
    const matchingSwitch = screen.getByRole('switch', { name: /Available for future matches/i });
    expect(matchingSwitch).toHaveAttribute('aria-checked', 'true');
    await user.click(matchingSwitch);
    expect(matchingSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Matching Paused')).toBeInTheDocument();
    await user.click(matchingSwitch);
    expect(matchingSwitch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Open for Matching')).toBeInTheDocument();

    // Easily adjust preferred number of students to 3
    await user.click(screen.getByRole('button', { name: '3 students' }));
    expect(screen.getByText(/Capacity: 1\/3 students/i)).toBeInTheDocument();

    // Easily add 21:00 slot timing
    await user.click(screen.getByRole('button', { name: '21:00' }));
    expect(screen.getByText('4 weekly slots')).toBeInTheDocument();

    // Cleanly navigate to Expertise & Domains and toggle Production ML
    await user.click(screen.getAllByRole('button', { name: /Expertise & Domains/i })[0]);
    expect(screen.getByText('Expertise & Guidance Domains')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Production ML' }));

    // Cleanly navigate to Alumni & Bio and fill optional GitHub URL below LinkedIn
    await user.click(screen.getByRole('button', { name: /Next: Alumni & Bio/i }));
    expect(screen.getByText('Alumni Affiliation, Role & Statement')).toBeInTheDocument();
    const githubInput = screen.getByLabelText(/GitHub URL/i);
    await user.type(githubInput, 'https://github.com/mentor-dev');

    // Save works from any tab with updated capacity, slots, domains, and optional GitHub link
    await user.click(screen.getByRole('button', { name: /Save Mentoring Settings/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          max_mentees: 3,
          github_url: 'https://github.com/mentor-dev',
          skills: expect.arrayContaining(['System Design', 'Python', 'Production ML']),
          availability: expect.objectContaining({
            days: expect.arrayContaining(['Mon', 'Wed']),
            time_slots: expect.arrayContaining(['19:00', '21:00']),
            slots: expect.arrayContaining(['Mon 21:00', 'Wed 21:00']),
          }),
        }),
      );
    });
  });

  it('supports viewing all profile sections at once via the View all toggle', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorProfilePage />
      </MemoryRouter>,
    );

    await screen.findByText('Weekly Slot Timings & Student Capacity');
    await user.click(screen.getByRole('button', { name: /View all/i }));

    expect(screen.getByText('Weekly Slot Timings & Student Capacity')).toBeInTheDocument();
    expect(screen.getByText('Expertise & Guidance Domains')).toBeInTheDocument();
    expect(screen.getByText('Alumni Affiliation, Role & Statement')).toBeInTheDocument();
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudentProfile from './StudentProfile';
import { studentsApi } from '@/api/students';

vi.mock('@/api/students', () => ({
  studentsApi: { getMeProfile: vi.fn(), updateMeProfile: vi.fn() },
}));

describe('StudentProfile custom roles and industries', () => {
  beforeEach(() => {
    vi.mocked(studentsApi.getMeProfile).mockResolvedValue({
      target_roles: ['ML Engineer', 'Robotics Engineer'],
      target_industries: ['Technology'],
      skills: ['Python'],
    } as never);
    vi.mocked(studentsApi.updateMeProfile).mockResolvedValue({} as never);
  });

  it('shows saved custom roles and saves new custom roles and industries', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentProfile />
      </MemoryRouter>,
    );

    // A saved role outside the preset list is still shown, so it can be removed.
    expect(await screen.findByRole('button', { name: 'Robotics Engineer' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Add your own target job role'), 'Cloud Engineer{Enter}');
    await user.type(screen.getByLabelText('Add your own preferred industry'), 'EdTech{Enter}');
    // Typing an existing option selects it instead of adding a duplicate.
    await user.type(screen.getByLabelText('Add your own preferred industry'), 'finance{Enter}');
    expect(screen.getByRole('button', { name: 'Cloud Engineer' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Finance' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(studentsApi.updateMeProfile).toHaveBeenCalled());
    const payload = vi.mocked(studentsApi.updateMeProfile).mock.calls[0][0] as Record<string, string[]>;
    expect(payload.target_roles).toEqual(['ML Engineer', 'Robotics Engineer', 'Cloud Engineer']);
    expect(payload.target_industries).toEqual(['Technology', 'EdTech', 'Finance']);
  });
});

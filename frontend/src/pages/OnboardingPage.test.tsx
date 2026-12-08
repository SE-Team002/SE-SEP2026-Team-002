import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingPage from './OnboardingPage';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';

const authState = {
  user: { id: 'u1', name: 'Asha', email: 'asha@study.iitm.ac.in', role: 'student', createdAt: '' },
  token: 'token',
  loginDemo: vi.fn(),
};

vi.mock('@/context/AuthContext', () => ({ useAuth: () => authState }));
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ isDark: true, toggleTheme: vi.fn() }) }));

function renderPage() {
  return render(
    <MemoryRouter>
      <OnboardingPage />
    </MemoryRouter>,
  );
}

async function goToProfileStep(user: ReturnType<typeof userEvent.setup>, role: 'Student' | 'BS Alumni') {
  await user.click(screen.getByRole('button', { name: new RegExp(role) }));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  await user.click(screen.getByRole('button', { name: 'Proceed' }));
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(studentsApi, 'getMeProfile').mockResolvedValue(null);
    vi.spyOn(mentorsApi, 'getMeProfile').mockResolvedValue(null);
  });

  it('saves the student profile and shows the completion step', async () => {
    const update = vi.spyOn(studentsApi, 'updateMeProfile').mockResolvedValue(
      {} as Awaited<ReturnType<typeof studentsApi.updateMeProfile>>,
    );
    const user = userEvent.setup();
    renderPage();

    await goToProfileStep(user, 'Student');
    expect(screen.getByText('Student Profile & Preferences')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Data Engineering' }));
    await user.click(screen.getByRole('button', { name: 'Save Profile & Continue' }));

    expect(await screen.findByText('Student Profile Ready')).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].career_interests).toContain('Data Engineering');
    expect(update.mock.calls[0][0].seeking_mentor).toBe(true);
  });

  it('blocks a mentor profile with no expertise selected', async () => {
    authState.user = { ...authState.user, role: 'mentor' };
    const update = vi.spyOn(mentorsApi, 'updateMeProfile');
    const user = userEvent.setup();
    renderPage();

    await goToProfileStep(user, 'BS Alumni');
    for (const domain of ['System Design', 'Production ML', 'Interview Prep']) {
      const chip = screen.queryAllByRole('button', { name: new RegExp(domain) })[0];
      if (chip) await user.click(chip);
    }
    await user.click(screen.getByRole('button', { name: 'Save Schedule & Finish' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/domain expertise/i);
    expect(update).not.toHaveBeenCalled();
    authState.user = { ...authState.user, role: 'student' };
  });
});

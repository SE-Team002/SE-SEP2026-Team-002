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

/** Role and company start empty, so a mentor types them in. */
async function fillMentorBackground(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Current Role/i), 'Data Engineer');
  await user.type(screen.getByLabelText(/Company/i), 'Acme Analytics');
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    authState.user = { id: 'u1', name: 'Asha', email: 'asha@study.iitm.ac.in', role: 'student', createdAt: '' };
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
    // The typed goal is kept together with the ticked preferences.
    const needs = String(update.mock.calls[0][0].mentoring_needs);
    expect(needs.split('\n')[0].trim().length).toBeGreaterThan(0);
    expect(needs).toContain('Wants help with: ');
  });

  it('lets students add their own domain and mentorship preference', async () => {
    const update = vi.spyOn(studentsApi, 'updateMeProfile').mockResolvedValue(
      {} as Awaited<ReturnType<typeof studentsApi.updateMeProfile>>,
    );
    const user = userEvent.setup();
    renderPage();
    await goToProfileStep(user, 'Student');

    await user.type(screen.getByLabelText('Add your own domain or speciality'), 'Computer Vision{Enter}');
    // Commas are removed so the saved preference list stays intact.
    await user.type(screen.getByLabelText('Add your own mentorship preference'), 'Research, papers');
    await user.click(screen.getAllByRole('button', { name: 'Add' })[1]);

    expect(screen.getByRole('button', { name: 'Computer Vision' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Research papers' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Save Profile & Continue' }));
    expect(await screen.findByText('Student Profile Ready')).toBeInTheDocument();
    expect(update.mock.calls[0][0].career_interests).toContain('Computer Vision');
    expect(String(update.mock.calls[0][0].mentoring_needs)).toContain('Research papers');
  });

  it('supports Diploma/Degree tags without subtext and degree-specific mentorship domains for students', async () => {
    const update = vi.spyOn(studentsApi, 'updateMeProfile').mockResolvedValue(
      {} as Awaited<ReturnType<typeof studentsApi.updateMeProfile>>,
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Student/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.queryByRole('button', { name: /Foundation/i })).not.toBeInTheDocument();
    const diplomaBtn = screen.getByRole('button', { name: 'Diploma Level' });
    const degreeBtn = screen.getByRole('button', { name: 'Degree Level' });
    expect(diplomaBtn).toBeInTheDocument();
    expect(degreeBtn).toBeInTheDocument();
    expect(
      diplomaBtn.compareDocumentPosition(degreeBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/Advanced BSc/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Core fundamentals/i)).not.toBeInTheDocument();

    await user.click(diplomaBtn);
    expect(screen.queryByText(/Applied projects/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Proceed' }));

    const degreeSelect = screen.getByLabelText(/Degree Track/i);
    expect(screen.getByRole('option', { name: 'BS in Data Science & Applications' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'BS in Electronic Systems' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'BS in Aeronautics & Space Technology' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'BS in Management & Data Science' })).toBeInTheDocument();

    // Default Data Science specialities
    expect(screen.getByRole('button', { name: 'Machine Learning & AI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Software Engineering' })).toBeInTheDocument();

    // Switch to Electronic Systems
    await user.selectOptions(degreeSelect, 'BS in Electronic Systems');
    expect(screen.queryByRole('button', { name: 'Machine Learning & AI' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Embedded Systems' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'VLSI & Chip Design' })).toBeInTheDocument();

    // Switch to Management & Data Science
    await user.selectOptions(degreeSelect, 'BS in Management & Data Science');
    expect(screen.queryByRole('button', { name: 'Embedded Systems' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Product Management' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Business Analytics' })).toBeInTheDocument();

    // Switch to Aeronautics & Space Technology
    await user.selectOptions(degreeSelect, 'BS in Aeronautics & Space Technology');
    expect(screen.queryByRole('button', { name: 'Product Management' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aerodynamics & CFD' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Propulsion Systems' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Aerodynamics & CFD' }));
    await user.click(screen.getByRole('button', { name: 'Save Profile & Continue' }));

    expect(await screen.findByText('Student Profile Ready')).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].program).toBe('BS in Aeronautics & Space Technology');
    expect(update.mock.calls[0][0].academic_level).toBe('Diploma');
    expect(update.mock.calls[0][0].career_interests).toEqual(['Aerodynamics & CFD']);
    expect(update.mock.calls[0][0].preferred_domains).toEqual(['Aerodynamics & CFD']);
  });

  it('blocks a mentor profile with no expertise selected before moving to schedule', async () => {
    authState.user = { ...authState.user, role: 'mentor' };
    const update = vi.spyOn(mentorsApi, 'updateMeProfile');
    const user = userEvent.setup();
    renderPage();

    await goToProfileStep(user, 'BS Alumni');
    expect(screen.getByText('Mentor Background & Expertise')).toBeInTheDocument();
    await fillMentorBackground(user);

    for (const domain of ['System Design', 'Production ML', 'Interview Prep']) {
      const chips = screen.getAllByRole('button', { name: new RegExp(domain) });
      expect(chips).toHaveLength(1);
      await user.click(chips[0]);
    }
    await user.click(screen.getByRole('button', { name: 'Continue to Schedule' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/domain expertise/i);
    expect(screen.queryByText('Capacity & Weekly Schedule')).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it('completes the multi-step mentor flow with simplified domain and schedule controls', async () => {
    authState.user = { ...authState.user, role: 'mentor' };
    const update = vi.spyOn(mentorsApi, 'updateMeProfile').mockResolvedValue(
      {} as Awaited<ReturnType<typeof mentorsApi.updateMeProfile>>,
    );
    const user = userEvent.setup();
    renderPage();

    await goToProfileStep(user, 'BS Alumni');
    expect(screen.getByText(/Step 3 of 5/i)).toBeInTheDocument();
    await fillMentorBackground(user);

    // Add a custom domain and verify it renders once as an active chip
    await user.type(screen.getByPlaceholderText(/Custom/i), 'FastAPI');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getAllByRole('button', { name: 'FastAPI' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Continue to Schedule' }));

    expect(await screen.findByText('Capacity & Weekly Schedule')).toBeInTheDocument();
    expect(screen.getByText(/Step 4 of 5/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/clock dial/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '3 students' }));
    await user.click(screen.getByRole('button', { name: '17:00' }));
    await user.click(screen.getByRole('button', { name: 'Save Schedule & Finish' }));

    expect(await screen.findByText('Mentor Schedule & Capacity Saved')).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].max_mentees).toBe(3);
    expect(update.mock.calls[0][0].skills).toContain('FastAPI');
    expect((update.mock.calls[0][0].availability as { slots: string[] }).slots).toContain('Mon 17:00');
  });
});

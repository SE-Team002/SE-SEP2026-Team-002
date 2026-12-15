import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MentorAssistant from './MentorAssistant';
import * as assistantApi from '@/api/assistant';

const authState = {
  user: { id: 'u1', name: 'Asha', email: 'asha@study.iitm.ac.in', role: 'student', createdAt: '' },
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => authState,
  useOptionalAuth: () => authState,
}));

describe('MentorAssistant (Aide)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    authState.user = {
      id: 'u1',
      name: 'Asha',
      email: 'asha@study.iitm.ac.in',
      role: 'student',
      createdAt: '',
    };
  });

  it('opens Aide and shows a short answer for the student', async () => {
    const ask = vi.spyOn(assistantApi, 'askAide').mockResolvedValue('Practice Blockchain next. Your radar is 53% aligned.');
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Open MentorLink Spark/i }));
    expect(screen.getByRole('heading', { name: 'Spark' })).toBeInTheDocument();
    expect(screen.getByText('Clarity for your next move.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Where am I on my skills?' }));

    expect(await screen.findByText(/Practice Blockchain next/i)).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith('Where am I on my skills?', undefined, []);
  });

  it('asks about the mentor’s selected mentee', async () => {
    authState.user.role = 'mentor';
    const ask = vi.spyOn(assistantApi, 'askAide').mockResolvedValue('The report says the portfolio is on track.');
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MentorAssistant role="mentor" activeMenteeId="rel-fresh" />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Open MentorLink Spark/i }));
    await user.click(screen.getByRole('button', { name: 'What did the latest report say?' }));

    expect(await screen.findByText(/portfolio is on track/i)).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith('What did the latest report say?', 'rel-fresh', []);
  });
});

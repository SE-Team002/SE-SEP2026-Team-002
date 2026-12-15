import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SessionPlanList from './SessionPlanList';
import type { SessionPlan } from '@/api/mentorships';

const SAMPLE_PLAN: SessionPlan = {
  relationship_id: 'rel-1',
  target_role: 'ML Engineer',
  total_sessions: 2,
  completed_sessions: 0,
  scheduled_sessions: 0,
  remaining_suggestions: 2,
  next_suggested: {
    key: 'focus:docker',
    order: 1,
    title: 'Docker fundamentals',
    objective: 'Practice building slim containers.',
    status: 'suggested',
    suggested_duration_minutes: 60,
  },
  items: [
    {
      key: 'focus:docker',
      order: 1,
      title: 'Docker fundamentals',
      objective: 'Practice building slim containers.',
      status: 'suggested',
      suggested_duration_minutes: 60,
    },
    {
      key: 'focus:sql',
      order: 2,
      title: 'SQL Query Tuning',
      objective: 'Analyze query plans.',
      status: 'suggested',
      suggested_duration_minutes: 45,
      edited_by_mentor: true,
      ai_duration_minutes: 60,
    },
  ],
};

describe('SessionPlanList', () => {
  it('displays suggested durations for AI session suggestions and mentor overrides', async () => {
    const user = userEvent.setup();
    render(<SessionPlanList plan={SAMPLE_PLAN} editable />);

    expect(screen.getByText(/Suggested length: ~60m\/session/)).toBeInTheDocument();
    expect(screen.getByText('Suggested: 60m')).toBeInTheDocument();
    expect(screen.getByText('Suggested: 45m (AI: 60m)')).toBeInTheDocument();

    const editButtons = screen.getAllByRole('button', { name: 'Edit this suggestion' });
    await user.click(editButtons[1]);
    expect(screen.getByRole('button', { name: 'AI suggested: 60m' })).toBeInTheDocument();
  });
});

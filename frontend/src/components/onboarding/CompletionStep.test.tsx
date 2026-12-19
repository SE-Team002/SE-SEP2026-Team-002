import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import CompletionStep from './CompletionStep';

const base = {
  role: 'mentor' as const,
  mentorCapacity: 2,
  mentorDays: ['Mon'],
  mentorTimeSlots: ['18:00'],
  mentorSlots: ['Mon 18:00'],
  mentorExpertise: ['Python'],
  authError: '',
  onEditMentorProfile: vi.fn(),
  handleCompleteAndGoDashboard: vi.fn(),
};

describe('CompletionStep', () => {
  it('tells a mentor awaiting approval to wait instead of opening the dashboard', () => {
    render(<MemoryRouter><CompletionStep {...base} awaitingApproval /></MemoryRouter>);
    expect(screen.getByText(/An admin will review your mentor account/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Done, sign out/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Go to Dashboard/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit in Mentor Profile/ })).not.toBeInTheDocument();
  });

  it('keeps the dashboard button for approved mentors', () => {
    render(<MemoryRouter><CompletionStep {...base} mentorVerified /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /Go to Dashboard/ })).toBeInTheDocument();
  });
});

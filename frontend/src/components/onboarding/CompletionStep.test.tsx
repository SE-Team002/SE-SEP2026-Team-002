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
  it('lets a mentor awaiting approval open the dashboard while explaining Discover visibility waits for approval', () => {
    render(<MemoryRouter><CompletionStep {...base} awaitingApproval /></MemoryRouter>);
    expect(screen.getByText(/appear in Student Discover once an admin approves your account/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Go to Dashboard/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit in Mentor Profile/ })).toBeInTheDocument();
  });

  it('keeps the dashboard button for approved mentors', () => {
    render(<MemoryRouter><CompletionStep {...base} mentorVerified /></MemoryRouter>);
    expect(screen.getByRole('button', { name: /Go to Dashboard/ })).toBeInTheDocument();
  });
});

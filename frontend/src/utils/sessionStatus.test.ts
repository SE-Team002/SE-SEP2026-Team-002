import { describe, expect, it } from 'vitest';
import type { MentorshipSessionItem } from '@/api/mentorships';
import {
  canMentorOpenPostSessionFeedback,
  getConcludedTiming,
  getLatestPastSessionId,
  getSessionDisplayStatus,
  hasMentorPostSessionFeedback,
  isJoinSessionWindowOpen,
  isUpcomingPlannedSession,
  needsMentorPostSessionFeedback,
} from './sessionStatus';

function makeSession(overrides: Partial<MentorshipSessionItem> = {}): MentorshipSessionItem {
  return {
    id: 's1',
    relationship_id: 'rel-1',
    created_by: 'm1',
    topic: 'System Design Sync',
    notes: '',
    scheduled_at: '2026-12-20T12:00:00Z',
    duration_minutes: 45,
    status: 'scheduled',
    mentor_confirmed: false,
    student_confirmed: false,
    ...overrides,
  };
}

describe('sessionStatus', () => {
  it('computes display status badges for concluded, cancelled, no_show, and confirmed states', () => {
    expect(getSessionDisplayStatus(makeSession({ status: 'completed' })).label).toBe('Concluded');
    expect(getSessionDisplayStatus(makeSession({ status: 'cancelled' })).label).toBe('Cancelled');
    expect(getSessionDisplayStatus(makeSession({ status: 'no_show' })).label).toBe('No Show');
    expect(getSessionDisplayStatus(makeSession({ mentor_confirmed: true })).label).toBe('Confirmed Scheduled');
    expect(getSessionDisplayStatus(makeSession({ student_confirmed: true })).label).toBe('Student Confirmed');
    expect(getSessionDisplayStatus(makeSession()).label).toBe('Scheduled');
  });

  it('detects concluded timing differences only when >= 5 minutes apart', () => {
    const close = getConcludedTiming(
      makeSession({
        status: 'completed',
        scheduled_at: '2026-12-20T12:00:00Z',
        completed_at: '2026-12-20T12:03:00Z',
      }),
    );
    expect(close.differsFromScheduled).toBe(false);

    const late = getConcludedTiming(
      makeSession({
        status: 'completed',
        scheduled_at: '2026-12-20T12:00:00Z',
        completed_at: '2026-12-20T12:30:00Z',
      }),
    );
    expect(late.differsFromScheduled).toBe(true);
  });

  it('evaluates mentor post-session feedback rules and latest past session editing', () => {
    const nowMs = new Date('2026-12-21T12:00:00Z').getTime();
    const pastNoFeedback = makeSession({ id: 'past-1', scheduled_at: '2026-12-19T10:00:00Z', notes: 'Rescheduled by mentor' });
    const pastWithFeedback = makeSession({ id: 'past-2', scheduled_at: '2026-12-20T10:00:00Z', mentor_feedback: 'Great progress' });
    const futureSession = makeSession({ id: 'future-1', scheduled_at: '2026-12-25T10:00:00Z' });

    expect(hasMentorPostSessionFeedback(pastNoFeedback)).toBe(false);
    expect(needsMentorPostSessionFeedback(pastNoFeedback, nowMs)).toBe(true);
    expect(hasMentorPostSessionFeedback(pastWithFeedback)).toBe(true);
    expect(getLatestPastSessionId([pastNoFeedback, pastWithFeedback, futureSession], nowMs)).toBe('past-2');

    expect(
      canMentorOpenPostSessionFeedback(futureSession, { allowEditLatest: true, latestPastSessionId: 'past-2', nowMs }),
    ).toBe(false);
    expect(
      canMentorOpenPostSessionFeedback(pastWithFeedback, { allowEditLatest: true, latestPastSessionId: 'past-2', nowMs }),
    ).toBe(true);
    expect(
      canMentorOpenPostSessionFeedback(pastWithFeedback, { allowEditLatest: false, latestPastSessionId: 'past-2', nowMs }),
    ).toBe(false);
  });

  it('opens the Join Session window within 2 days before start and identifies upcoming planned sessions', () => {
    const session = makeSession({ scheduled_at: '2026-12-25T12:00:00Z', duration_minutes: 60 });
    expect(isJoinSessionWindowOpen(session, new Date('2026-12-20T12:00:00Z').getTime())).toBe(false);
    expect(isJoinSessionWindowOpen(session, new Date('2026-12-24T12:00:00Z').getTime())).toBe(true);
    expect(isUpcomingPlannedSession(session, new Date('2026-12-24T12:00:00Z').getTime())).toBe(true);
    expect(isUpcomingPlannedSession(makeSession({ mentor_confirmed: true }), new Date('2026-12-19T12:00:00Z').getTime())).toBe(false);
  });
});

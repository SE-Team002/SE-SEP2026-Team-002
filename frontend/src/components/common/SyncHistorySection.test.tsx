import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SyncHistorySection from './SyncHistorySection';
import SyncWorkspaceCard from '@/components/dashboard/SyncWorkspaceCard';
import { mentorshipsApi, type ProgressEntry } from '@/api/mentorships';
import {
  buildArtifactPinSubmission,
  buildPreCallPulseSubmission,
} from '@/utils/syncBriefArtifacts';

function makePulseEntry(index: number, isoDate: string): ProgressEntry {
  const payload = buildPreCallPulseSubmission({
    status: index % 2 === 0 ? 'moving' : 'stuck',
    question: `Prep note #${index}`,
    authorRole: 'student',
  });
  return {
    id: `pulse-entry-${index}`,
    relationship_id: 'rel-1',
    created_at: isoDate,
    ...payload,
  };
}

function makeArtifactEntry(
  index: number,
  kind: 'proof' | 'resource',
  isoDate: string,
): ProgressEntry {
  const payload = buildArtifactPinSubmission({
    kind,
    categoryLabel: kind === 'proof' ? 'Project Link' : 'Study Guide',
    title: `${kind === 'proof' ? 'Shared Work' : 'Study Guide'} #${index}`,
    url: `https://example.com/item-${index}`,
    note: `Detailed note for item #${index}`,
    addedByRole: kind === 'proof' ? 'student' : 'mentor',
  });
  return {
    id: `art-entry-${index}`,
    relationship_id: 'rel-1',
    created_at: isoDate,
    ...payload,
  };
}

describe('Session Prep and Work & Guides history', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('caps SyncWorkspaceCard at top 5 latest Session Prep and top 5 latest Work & Guides items with a link to full history', async () => {
    const user = userEvent.setup();
    const pulses = Array.from({ length: 7 }, (_, i) => {
      const idx = i + 1;
      return makePulseEntry(idx, `2026-12-${String(idx).padStart(2, '0')}T10:00:00Z`);
    });
    const artifacts = Array.from({ length: 7 }, (_, i) => {
      const idx = i + 1;
      return makeArtifactEntry(
        idx,
        idx % 2 === 0 ? 'resource' : 'proof',
        `2026-12-${String(idx).padStart(2, '0')}T11:00:00Z`,
      );
    });

    render(
      <MemoryRouter>
        <SyncWorkspaceCard
          perspective="student"
          relationshipId="rel-1"
          tasks={[]}
          progressEntries={[...pulses, ...artifacts]}
        />
      </MemoryRouter>,
    );

    // Session Prep tab: top 5 latest (#7 down to #3); #1 and #2 stay in full history.
    expect(screen.getByText('Prep note #7')).toBeInTheDocument();
    expect(screen.getByText('Prep note #3')).toBeInTheDocument();
    expect(screen.queryByText('Prep note #2')).not.toBeInTheDocument();
    expect(screen.queryByText('Prep note #1')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all 7/i })).toHaveAttribute(
      'href',
      '/dashboard/student/mentorship#shared-history',
    );

    // Work & Guides tab: top 5 latest (#7 down to #3); #1 and #2 omitted on card.
    await user.click(screen.getByRole('tab', { name: /Work & Guides/i }));
    expect(screen.getByText('Shared Work #7')).toBeInTheDocument();
    expect(screen.getByText('Study Guide #6')).toBeInTheDocument();
    expect(screen.getByText('Shared Work #3')).toBeInTheDocument();
    expect(screen.queryByText('Study Guide #2')).not.toBeInTheDocument();
    expect(screen.queryByText('Shared Work #1')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all 7 in full history/i })).toHaveAttribute(
      'href',
      '/dashboard/student/mentorship#shared-history',
    );
  });

  it('links mentor SyncWorkspaceCard to /dashboard/mentor/mentees#shared-history', () => {
    const pulses = [makePulseEntry(1, '2026-12-01T10:00:00Z')];
    render(
      <MemoryRouter>
        <SyncWorkspaceCard
          perspective="mentor"
          relationshipId="rel-1"
          studentName="Rohan Mehta"
          tasks={[]}
          progressEntries={pulses}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Full History/i })).toHaveAttribute(
      'href',
      '/dashboard/mentor/mentees#shared-history',
    );
  });

  it('renders all 7+ entries in SyncHistorySection with filters and lets mentors mark shared work checked', async () => {
    const user = userEvent.setup();
    const submitSpy = vi
      .spyOn(mentorshipsApi, 'submitProgressUpdate')
      .mockResolvedValue({ ok: true });
    const onUpdated = vi.fn();

    const pulses = Array.from({ length: 7 }, (_, i) => {
      const idx = i + 1;
      return makePulseEntry(idx, `2026-12-${String(idx).padStart(2, '0')}T10:00:00Z`);
    });
    const artifacts = Array.from({ length: 7 }, (_, i) => {
      const idx = i + 1;
      return makeArtifactEntry(
        idx,
        idx % 2 === 0 ? 'resource' : 'proof',
        `2026-12-${String(idx).padStart(2, '0')}T11:00:00Z`,
      );
    });

    render(
      <SyncHistorySection
        perspective="mentor"
        relationshipId="rel-1"
        studentName="Rohan Mehta"
        progressEntries={[...pulses, ...artifacts]}
        onUpdated={onUpdated}
      />,
    );

    // All 7 prep notes and all 7 work/guide items are visible without truncation
    expect(screen.getByText('Prep note #1')).toBeInTheDocument();
    expect(screen.getByText('Prep note #7')).toBeInTheDocument();
    expect(screen.getByText('Shared Work #1')).toBeInTheDocument();
    expect(screen.getByText('Study Guide #6')).toBeInTheDocument();

    // Filter to Study Guides only
    await user.click(screen.getByRole('button', { name: /Study Guides \(3\)/i }));
    expect(screen.getByText('Study Guide #6')).toBeInTheDocument();
    expect(screen.queryByText('Prep note #7')).not.toBeInTheDocument();
    expect(screen.queryByText('Shared Work #7')).not.toBeInTheDocument();

    // Filter to Shared Work and mark the first item Checked
    await user.click(screen.getByRole('button', { name: /Shared Work \(4\)/i }));
    const markCheckedBtns = screen.getAllByRole('button', { name: /Mark Checked/i });
    await user.click(markCheckedBtns[0]);
    await user.type(screen.getByPlaceholderText(/Short comment \(optional\)/i), 'Looks solid');
    await user.click(screen.getByRole('button', { name: /Save Check/i }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(
        'rel-1',
        expect.objectContaining({
          goal_title: expect.stringContaining('Checked Work: Shared Work #7'),
        }),
      );
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it('updates SyncWorkspaceCard subheading on hovering Session Prep and Work & Guides for student and mentor', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MemoryRouter>
        <SyncWorkspaceCard
          perspective="student"
          relationshipId="rel-1"
          tasks={[]}
          progressEntries={[]}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/Share how you are doing, note where you need help, and list questions/i),
    ).toBeInTheDocument();

    const workTab = screen.getByRole('tab', { name: /Work & Guides/i });
    await user.hover(workTab);
    expect(
      screen.getByText(/Share project links, code, or assignments for review, and open study guides/i),
    ).toBeInTheDocument();

    await user.unhover(workTab);
    expect(
      screen.getByText(/Share how you are doing, note where you need help, and list questions/i),
    ).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <SyncWorkspaceCard
          perspective="mentor"
          relationshipId="rel-1"
          studentName="Rohan Mehta"
          tasks={[]}
          progressEntries={[]}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/See how Rohan is doing, spot any blockers, and reply to questions/i),
    ).toBeInTheDocument();

    await user.hover(screen.getByRole('tab', { name: /Work & Guides/i }));
    expect(
      screen.getByText(/Review Rohan's shared project links, mark work checked, and save helpful study guides/i),
    ).toBeInTheDocument();
  });
});

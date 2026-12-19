import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProgressEntry } from '@/api/mentorships';
import { buildPreCallPulseSubmission } from '@/utils/syncBriefArtifacts';
import PastSessionPrepCard from './PastSessionPrepCard';

function entry(id: string, createdAt: string, input: Parameters<typeof buildPreCallPulseSubmission>[0]): ProgressEntry {
  return { id, relationship_id: 'rel-1', created_at: createdAt, ...buildPreCallPulseSubmission(input) };
}

describe('PastSessionPrepCard', () => {
  it('lists every session prep update, not just the latest', () => {
    render(
      <PastSessionPrepCard
        progressEntries={[
          entry('p1', '2026-12-10T10:00:00Z', {
            status: 'moving', question: 'Finished the EDA notebook', authorRole: 'student',
          }),
          entry('p2', '2026-12-12T10:00:00Z', {
            status: 'blocked', question: 'Model overfits badly',
            artifactUrl: 'https://github.com/me/project', authorRole: 'student',
          }),
          { id: 'n1', relationship_id: 'rel-1', goal_title: 'Resume review', notes: 'Normal note' },
        ]}
      />,
    );

    expect(screen.getByText('Past Session Prep (2)')).toBeInTheDocument();
    expect(screen.getByText('Finished the EDA notebook')).toBeInTheDocument();
    expect(screen.getByText('Model overfits badly')).toBeInTheDocument();
    expect(screen.getByText('Stuck')).toBeInTheDocument();
    expect(screen.getByText('Going Well')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Shared Link/ })).toHaveAttribute('href', 'https://github.com/me/project');
    expect(screen.queryByText('Normal note')).not.toBeInTheDocument();
  });

  it('explains where to send one when there are none', () => {
    render(<PastSessionPrepCard progressEntries={[]} />);
    expect(screen.getByText('Past Session Prep (0)')).toBeInTheDocument();
  });
});

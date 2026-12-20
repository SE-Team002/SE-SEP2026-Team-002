import { describe, expect, it } from 'vitest';
import type { ProgressEntry } from '@/api/mentorships';
import { mergeProgressTasks } from './progressTasks';

function makeEntry(overrides: Partial<ProgressEntry>): ProgressEntry {
  return {
    id: 'p1',
    relationship_id: 'rel-1',
    created_by: 'u1',
    goal_title: 'Build SQL Portfolio',
    milestone: 'Data Engineering',
    notes: 'Due Friday',
    progress_percent: 0,
    task_completed: false,
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

describe('mergeProgressTasks', () => {
  it('deduplicates append-only entries by goal title case-insensitively and preserves completed state', () => {
    const tasks = mergeProgressTasks([
      makeEntry({ id: '1', goal_title: 'Build SQL Portfolio', task_completed: false }),
      makeEntry({ id: '2', goal_title: 'build sql portfolio', progress_percent: 100, task_completed: true }),
    ]);

    expect(tasks).toHaveLength(1);
    expect(tasks[0].done).toBe(true);
    expect(tasks[0].title).toBe('Build SQL Portfolio');
  });

  it('filters out final reports and overall progress summary entries', () => {
    const tasks = mergeProgressTasks([
      makeEntry({ id: '1', milestone: 'MENTORSHIP_FINAL_REPORT', goal_title: 'Final Report' }),
      makeEntry({ id: '2', overall_progress: 'on_track', goal_title: 'Overall Summary' }),
      makeEntry({ id: '3', goal_title: 'Prepare Resume' }),
    ]);

    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('Prepare Resume');
  });

  it('falls back to created_at date or defaultDue when notes are empty', () => {
    const tasks = mergeProgressTasks(
      [
        makeEntry({ id: '1', goal_title: 'Task A', notes: '', created_at: '2026-12-15T08:00:00Z' }),
        makeEntry({ id: '2', goal_title: 'Task B', notes: '', created_at: '' }),
      ],
      'Cycle 1',
    );

    expect(tasks[0].due).toBe('2026-12-15');
    expect(tasks[1].due).toBe('Cycle 1');
  });
});

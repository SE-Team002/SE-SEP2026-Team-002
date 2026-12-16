import type { ProgressEntry } from '@/api/mentorships';
import { isTranscriptProgressEntry } from '@/utils/menteeTranscript';
import { isWorkspaceSyncEntry } from '@/utils/syncBriefArtifacts';

export interface DashboardTaskItem {
  id: string;
  title: string;
  due: string;
  category: string;
  done: boolean;
}

/** Merge append-only backend progress entries by goal title so completed milestones reflect latest status once. */
export function mergeProgressTasks(
  entries: ProgressEntry[],
  defaultDue = 'Current Cycle',
): DashboardTaskItem[] {
  const byTitle = new Map<string, DashboardTaskItem>();
  for (const entry of entries) {
    if (
      entry.overall_progress ||
      entry.milestone === 'MENTORSHIP_FINAL_REPORT' ||
      isTranscriptProgressEntry(entry) ||
      isWorkspaceSyncEntry(entry)
    ) {
      continue;
    }
    const title = (entry.goal_title || entry.milestone || 'Mentorship Milestone').trim();
    const key = title.toLowerCase();
    const isDone = Boolean(entry.task_completed || entry.progress_percent === 100);
    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, {
        id: entry.id,
        title,
        due: entry.notes || (entry.created_at ? entry.created_at.split('T')[0] : defaultDue),
        category: entry.milestone || 'General',
        done: isDone,
      });
    } else if (isDone && !existing.done) {
      existing.done = true;
    }
  }
  return Array.from(byTitle.values());
}

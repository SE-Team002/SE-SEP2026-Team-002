import { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  History,
  MessageSquareText,
} from 'lucide-react';
import type { MentorshipSessionItem, ProgressEntry } from '@/api/mentorships';
import { formatDateTime } from '@/utils/format';
import { buildMenteeHistory, type MenteeHistoryItem } from '@/utils/mentorshipReport';

interface MenteeHistoryCardProps {
  studentName: string;
  sessions: MentorshipSessionItem[];
  progressEntries: ProgressEntry[];
}

type HistoryFilter = 'all' | 'tasks' | 'feedbacks' | 'reschedules';

function badgeStyle(variant: MenteeHistoryItem['badgeVariant']): string {
  switch (variant) {
    case 'emerald':
      return 'badge-emerald';
    case 'yellow':
      return 'badge-yellow';
    case 'red':
      return 'px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 font-semibold';
    default:
      return 'badge-black';
  }
}

export default function MenteeHistoryCard({
  studentName,
  sessions,
  progressEntries,
}: MenteeHistoryCardProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const history = useMemo(
    () => buildMenteeHistory(sessions, progressEntries),
    [sessions, progressEntries],
  );

  // Deduplicate "All Activity" rows that share the same session id (e.g. keep session card + feedback cleanly distinct)
  const dedupedAllItems = useMemo(() => {
    const feedbackSessionIds = new Set(
      history.items
        .filter((i) => i.id.startsWith('hist-sess-') && i.category === 'feedback')
        .map((i) => i.id.replace('hist-sess-', '')),
    );
    return history.items.filter((item) => {
      if (item.category === 'session' && item.id.startsWith('hist-sess-')) {
        const rawId = item.id.replace('hist-sess-', '');
        if (feedbackSessionIds.has(rawId) && item.detail) {
          return false;
        }
      }
      return true;
    });
  }, [history.items]);

  const taskItems = useMemo(
    () => history.items.filter((i) => i.category === 'task'),
    [history.items],
  );
  const feedbackItems = useMemo(
    () => history.items.filter((i) => i.category === 'feedback'),
    [history.items],
  );
  const scheduleAndRescheduleItems = useMemo(
    () => history.items.filter((i) => i.category === 'reschedule' || i.category === 'session'),
    [history.items],
  );

  const visibleItems =
    filter === 'tasks'
      ? taskItems
      : filter === 'feedbacks'
        ? feedbackItems
        : filter === 'reschedules'
          ? scheduleAndRescheduleItems
          : dedupedAllItems;

  return (
    <section
      aria-label="Mentee Complete History"
      className="card p-5 space-y-4 text-black dark:text-white"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <History size={15} className="text-emerald-600 dark:text-emerald-400" />
            <span>Complete History · {studentName}</span>
          </h2>
          <p className="text-[11px] text-black/55 dark:text-white/55 mt-0.5">
            Full record of allotted tasks, session feedbacks, progress reports, reschedules, and cancellations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono shrink-0">
          <span className="badge-emerald">{taskItems.length} Tasks</span>
          <span className="badge-black">{feedbackItems.length} Feedbacks</span>
          <span className="badge-yellow">{history.rescheduleOrCancelledCount} Reschedules / Cancelled</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {(
          [
            ['all', `All Activity (${dedupedAllItems.length})`, History],
            ['tasks', `Allotted Tasks (${taskItems.length})`, ClipboardCheck],
            ['feedbacks', `Feedbacks (${feedbackItems.length})`, MessageSquareText],
            [
              'reschedules',
              `Reschedules & Sessions (${scheduleAndRescheduleItems.length})`,
              CalendarClock,
            ],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                  : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/10 dark:border-white/10 text-black/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={12} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {visibleItems.length === 0 ? (
        <p className="text-xs text-black/50 dark:text-white/50 p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 text-center">
          No entries recorded in this category yet.
        </p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-1.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {item.category === 'task' && item.badge === 'Task Completed' && (
                      <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <p className="font-semibold text-black dark:text-white truncate">{item.title}</p>
                  </div>
                  {(item.dateIso || item.subtitle) && (
                    <p className="text-[10px] text-black/55 dark:text-white/55 font-mono mt-0.5">
                      {item.dateIso ? formatDateTime(item.dateIso) : ''}
                      {item.dateIso && item.subtitle ? ' · ' : ''}
                      {item.subtitle || ''}
                    </p>
                  )}
                </div>

                <span className={`${badgeStyle(item.badgeVariant)} text-[10px] shrink-0`}>
                  {item.badge}
                </span>
              </div>

              {item.detail && (
                <p className="text-[11px] text-black/80 dark:text-white/85 leading-relaxed">
                  {item.detail}
                </p>
              )}
              {item.secondaryDetail && (
                <p className="text-[10px] text-black/55 dark:text-white/55 border-t border-black/10 dark:border-white/10 pt-1">
                  {item.secondaryDetail}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

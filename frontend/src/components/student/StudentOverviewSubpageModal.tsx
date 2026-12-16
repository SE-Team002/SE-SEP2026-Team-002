import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  MessageSquareText,
  Target,
  X,
} from 'lucide-react';
import type { MentorshipSessionItem, ProgressEntry } from '@/api/mentorships';
import { useDialogModal } from '@/hooks/useDialogModal';
import { formatDateTime } from '@/utils/format';
import {
  extractMentorshipFeedbacks,
  type MentorshipFeedbackEntry,
} from '@/utils/mentorshipReport';
import type { DashboardTaskItem } from '@/utils/progressTasks';

export type StudentSubpageTab = 'tasks' | 'feedbacks';

interface StudentOverviewSubpageModalProps {
  open: boolean;
  initialTab: StudentSubpageTab;
  focusedTaskId?: string | null;
  focusedFeedbackId?: string | null;
  mentorName?: string | null;
  mentorRole?: string | null;
  tasks: DashboardTaskItem[];
  sessions: MentorshipSessionItem[];
  progressEntries: ProgressEntry[];
  onClose: () => void;
}

function sourceLabel(fb: MentorshipFeedbackEntry): string {
  if (fb.source === 'progress_report') return 'Progress Report';
  if (fb.source === 'session_feedback') return 'Session Feedback';
  return 'Session Note';
}

export default function StudentOverviewSubpageModal({
  open,
  initialTab,
  focusedTaskId = null,
  focusedFeedbackId = null,
  mentorName,
  mentorRole,
  tasks,
  sessions,
  progressEntries,
  onClose,
}: StudentOverviewSubpageModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<StudentSubpageTab>(initialTab);
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');

  useDialogModal(dialogRef, open, onClose);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setTaskFilter('all');
  }, [open, initialTab, focusedTaskId, focusedFeedbackId]);

  const feedbacks = useMemo(
    () => extractMentorshipFeedbacks(sessions, progressEntries),
    [sessions, progressEntries],
  );

  const actionItemsBySessionId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of sessions) {
      if (s.action_items && s.action_items.length > 0) {
        map.set(`sess-${s.id}`, s.action_items);
      }
    }
    return map;
  }, [sessions]);

  const completedCount = tasks.filter((t) => t.done).length;
  const pendingCount = tasks.length - completedCount;

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'completed') return tasks.filter((t) => t.done);
    if (taskFilter === 'pending') return tasks.filter((t) => !t.done);
    return tasks;
  }, [tasks, taskFilter]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-1.5rem,52rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {open && (
        <article className="card w-full overflow-hidden shadow-2xl text-black dark:text-white bg-white dark:bg-[#171b19] border border-black/10 dark:border-white/15">
          {/* Notion-style top breadcrumb bar */}
          <header className="px-6 py-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3 bg-black/[0.02] dark:bg-white/[0.03]">
            <nav
              aria-label="Subpage breadcrumb"
              className="flex items-center gap-1.5 text-xs text-black/60 dark:text-white/60 min-w-0"
            >
              <button
                type="button"
                onClick={onClose}
                className="hover:text-black dark:hover:text-white font-medium cursor-pointer truncate"
              >
                Student Dashboard
              </button>
              <ChevronRight size={13} className="shrink-0 opacity-60" />
              <span className="font-semibold text-black dark:text-white truncate">
                {activeTab === 'tasks' ? 'Allotted Tasks' : 'Mentor Feedbacks'}
              </span>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/dashboard/student/mentorship"
                onClick={onClose}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition"
              >
                <span>Full Mentorship Page</span>
                <ArrowUpRight size={12} />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close subpage"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-black/55 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </header>

          {/* Notion-style document body */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* Page icon + H1 + Notion properties block */}
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                  {activeTab === 'tasks' ? (
                    <ClipboardList
                      size={20}
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                  ) : (
                    <MessageSquareText
                      size={20}
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <h1
                    id={titleId}
                    className="text-2xl font-bold tracking-tight text-black dark:text-white"
                  >
                    {activeTab === 'tasks'
                      ? 'Allotted Tasks & Milestones'
                      : 'Session Feedbacks & Notes'}
                  </h1>
                  <p className="text-xs text-black/55 dark:text-white/60 mt-0.5">
                    {activeTab === 'tasks'
                      ? 'Complete overview of milestones assigned by your mentor, domains, and target notes.'
                      : 'Chronological overview of qualitative feedback, session notes, and action items.'}
                  </p>
                </div>
              </div>

              {/* Notion-style properties table */}
              <div className="rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] divide-y divide-black/10 dark:divide-white/10 text-xs">
                <div className="grid grid-cols-[130px_1fr] px-3.5 py-2 items-center">
                  <span className="text-black/50 dark:text-white/50 font-medium">Mentor</span>
                  <span className="font-semibold text-black dark:text-white">
                    {mentorName || 'Unassigned'}
                    {mentorRole ? ` · ${mentorRole}` : ''}
                  </span>
                </div>
                <div className="grid grid-cols-[130px_1fr] px-3.5 py-2 items-center">
                  <span className="text-black/50 dark:text-white/50 font-medium">
                    {activeTab === 'tasks' ? 'Completion' : 'Recorded Notes'}
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                    {activeTab === 'tasks'
                      ? `${completedCount} completed · ${pendingCount} pending (${tasks.length} total)`
                      : `${feedbacks.length} feedback / note item(s)`}
                  </span>
                </div>
              </div>
            </div>

            {/* Subpage View Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 pb-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('tasks')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    activeTab === 'tasks'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                >
                  <Target size={13} />
                  <span>Allotted Tasks ({tasks.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('feedbacks')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    activeTab === 'feedbacks'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                >
                  <MessageSquareText size={13} />
                  <span>Feedbacks ({feedbacks.length})</span>
                </button>
              </div>

              {activeTab === 'tasks' && tasks.length > 0 && (
                <div className="flex items-center gap-1 text-[11px]">
                  {(['all', 'pending', 'completed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTaskFilter(f)}
                      className={`px-2.5 py-1 rounded-full font-semibold capitalize cursor-pointer transition ${
                        taskFilter === f
                          ? 'bg-black/15 dark:bg-white/20 text-black dark:text-white'
                          : 'text-black/55 dark:text-white/55 hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Subpage Blocks */}
            {activeTab === 'tasks' ? (
              filteredTasks.length === 0 ? (
                <div className="py-10 text-center text-xs text-black/50 dark:text-white/50 rounded-2xl border border-dashed border-black/15 dark:border-white/15">
                  No {taskFilter === 'all' ? '' : `${taskFilter} `}allotted tasks recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTasks.map((task) => {
                    const isFocused = Boolean(focusedTaskId && task.id === focusedTaskId);
                    return (
                      <div
                        key={task.id}
                        className={`p-4 rounded-2xl border transition space-y-2 ${
                          isFocused
                            ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/25'
                            : 'border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            {task.done ? (
                              <CheckCircle2
                                size={16}
                                className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                              />
                            ) : (
                              <Target
                                size={16}
                                className="text-amber-500 shrink-0 mt-0.5"
                              />
                            )}
                            <div className="min-w-0">
                              <h2 className="text-sm font-bold text-black dark:text-white leading-snug">
                                {task.title}
                              </h2>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-black/55 dark:text-white/60">
                                <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 font-mono text-[10px]">
                                  {task.category}
                                </span>
                                {task.due && (
                                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                                    <Calendar size={11} />
                                    {task.due}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] shrink-0 ${
                              task.done ? 'badge-emerald' : 'badge-yellow'
                            }`}
                          >
                            {task.done ? 'Completed' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : feedbacks.length === 0 ? (
              <div className="py-10 text-center text-xs text-black/50 dark:text-white/50 rounded-2xl border border-dashed border-black/15 dark:border-white/15">
                No session feedbacks or mentor notes have been recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {feedbacks.map((fb) => {
                  const isFocused = Boolean(focusedFeedbackId && fb.id === focusedFeedbackId);
                  const sessionActions = actionItemsBySessionId.get(fb.id) || [];
                  return (
                    <div
                      key={fb.id}
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        isFocused
                          ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/25'
                          : 'border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-sm font-bold text-black dark:text-white leading-snug">
                            {fb.title}
                          </h2>
                          <p className="text-[11px] text-black/55 dark:text-white/60 font-mono mt-0.5 flex flex-wrap items-center gap-2">
                            {fb.dateIso && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={11} />
                                {formatDateTime(fb.dateIso)}
                              </span>
                            )}
                            {fb.durationMinutes && (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={11} />
                                {fb.durationMinutes} min
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {fb.overallProgress && (
                            <span className="badge-emerald text-[10px] capitalize">
                              {fb.overallProgress.replace(/_/g, ' ')}
                            </span>
                          )}
                          <span className="badge-black text-[10px]">
                            {sourceLabel(fb)}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs text-black/85 dark:text-white/85 leading-relaxed whitespace-pre-wrap">
                        {fb.feedbackText}
                      </div>

                      {fb.secondaryText && (
                        <p className="text-[11px] text-black/65 dark:text-white/65 leading-relaxed flex items-start gap-1.5">
                          <FileText size={12} className="shrink-0 mt-0.5 opacity-70" />
                          <span>{fb.secondaryText}</span>
                        </p>
                      )}

                      {sessionActions.length > 0 && (
                        <div className="pt-1 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                            Session Action Items
                          </span>
                          <ul className="list-disc pl-4 text-xs text-black/80 dark:text-white/80 space-y-0.5">
                            {sessionActions.map((act, idx) => (
                              <li key={idx}>{act}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </article>
      )}
    </dialog>
  );
}

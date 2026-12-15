import { useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { SessionPlan, SessionPlanItem } from '@/api/mentorships';
import { formatSuggestedDuration } from '@/utils/format';

interface SessionPlanListProps {
  plan: SessionPlan;
  /** Optional cap on how many items to show. */
  limit?: number;
  /** Let the mentor edit and schedule AI-suggested sessions. */
  editable?: boolean;
  /** Save an edit; may return a promise. A rejected promise keeps the editor open. */
  onUpdateItem?: (item: SessionPlanItem, patch: Partial<SessionPlanItem>) => void | Promise<void>;
  /** Go back to the AI wording for an edited suggestion. */
  onResetItem?: (item: SessionPlanItem) => void | Promise<void>;
  onScheduleItem?: (item: SessionPlanItem) => void;
  /** Remove a suggestion from the plan (it can be restored). */
  onRemoveItem?: (item: SessionPlanItem) => void | Promise<void>;
  /** Bring back a removed suggestion by key. */
  onRestoreItem?: (key: string) => void | Promise<void>;
  /** Cancel a scheduled (not yet attended) session. */
  onCancelSession?: (item: SessionPlanItem) => void | Promise<void>;
}

interface Draft {
  title: string;
  objective: string;
  duration: number;
}

const STATUS_STYLE = {
  done: {
    icon: CheckCircle2,
    label: 'Done',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    pillClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  scheduled: {
    icon: CalendarClock,
    label: 'Scheduled',
    iconClass: 'text-sky-600 dark:text-sky-400',
    pillClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  },
  suggested: {
    icon: Sparkles,
    label: 'Suggested',
    iconClass: 'text-amber-600 dark:text-amber-400',
    pillClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25',
  },
} as const;

/** Ordered list of done, scheduled and suggested sessions for a mentorship. */
export default function SessionPlanList({
  plan,
  limit,
  editable = false,
  onUpdateItem,
  onResetItem,
  onScheduleItem,
  onRemoveItem,
  onRestoreItem,
  onCancelSession,
}: SessionPlanListProps) {
  const [editingOrder, setEditingOrder] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [draft, setDraft] = useState<Draft>({ title: '', objective: '', duration: 45 });
  const items = limit ? plan.items.slice(0, limit) : plan.items;

  function startEdit(item: SessionPlanItem) {
    setEditingOrder(item.order);
    setEditError('');
    setDraft({
      title: item.title,
      objective: item.objective || '',
      duration: item.suggested_duration_minutes || 45,
    });
  }

  async function saveEdit(item: SessionPlanItem) {
    const duration = Math.min(180, Math.max(15, Number(draft.duration) || 45));
    setSaving(true);
    setEditError('');
    try {
      await onUpdateItem?.(item, {
        title: draft.title.trim() || item.title,
        objective: draft.objective.trim(),
        suggested_duration_minutes: duration,
      });
      setEditingOrder(null);
    } catch {
      setEditError('Could not save this change. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-semibold whitespace-nowrap">
          {plan.completed_sessions} of {plan.total_sessions} done
        </span>
        {plan.scheduled_sessions > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 font-semibold whitespace-nowrap">
            {plan.scheduled_sessions} scheduled
          </span>
        )}
        {plan.remaining_suggestions > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 font-semibold whitespace-nowrap">
            {plan.remaining_suggestions} suggested
          </span>
        )}
        {plan.next_suggested?.suggested_duration_minutes && (
          <span className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/75 font-mono text-[11px] whitespace-nowrap">
            Suggested length: {formatSuggestedDuration(plan.next_suggested.suggested_duration_minutes)}/session
          </span>
        )}
        {plan.target_role && (
          <span className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/75 text-[11px] font-medium whitespace-nowrap">
            Target: {plan.target_role}
          </span>
        )}
      </div>

      <ol className="space-y-2.5">
        {items.map((item) => {
          const style = STATUS_STYLE[item.status] || STATUS_STYLE.suggested;
          const Icon = style.icon;
          const isTranscriptLesson = Boolean(item.key?.startsWith('transcript:'));
          const canEdit = editable && item.status === 'suggested' && !isTranscriptLesson;
          const canCancel = editable && item.status === 'scheduled' && !!item.session_id && !!onCancelSession;
          const isEditing = canEdit && editingOrder === item.order;

          return (
            <li
              key={`${item.order}-${item.title}`}
              className="p-3.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 space-y-2"
            >
              {isEditing ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-black/70 dark:text-white/70">
                      #{item.order}
                    </span>
                    <span className="font-semibold text-black/75 dark:text-white/80">
                      Edit suggested session
                    </span>
                  </div>
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder="Session topic"
                    className="input text-xs py-1.5"
                  />
                  <textarea
                    value={draft.objective}
                    onChange={(e) => setDraft((d) => ({ ...d, objective: e.target.value }))}
                    placeholder="Objective (optional)"
                    rows={2}
                    className="input text-xs py-1.5 resize-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[11px] text-black/60 dark:text-white/60">Duration (min)</label>
                    <input
                      type="number"
                      min={15}
                      max={180}
                      value={draft.duration}
                      onChange={(e) => setDraft((d) => ({ ...d, duration: Number(e.target.value) }))}
                      className="input text-xs py-1 w-20"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          duration: item.ai_duration_minutes || item.suggested_duration_minutes || 45,
                        }))
                      }
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      AI suggested: {item.ai_duration_minutes || item.suggested_duration_minutes || 45}m
                    </button>
                  </div>
                  {editError && <p className="text-[11px] text-red-500">{editError}</p>}
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => saveEdit(item)}
                      disabled={saving}
                      className="btn-primary text-xs py-1 px-3 flex items-center gap-1"
                    >
                      <Check size={12} /> {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingOrder(null)}
                      className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
                    >
                      <X size={12} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-black/70 dark:text-white/70">
                        #{item.order}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${style.pillClass}`}
                      >
                        <Icon size={11} className={style.iconClass} aria-hidden="true" />
                        <span>{style.label}</span>
                      </span>
                      {isTranscriptLesson && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                          From Transcript
                        </span>
                      )}
                      {item.edited_by_mentor && (
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          title={item.ai_title ? `AI suggested: ${item.ai_title}` : undefined}
                        >
                          Edited by mentor
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.suggested_duration_minutes ? (
                        <span
                          className={`inline-flex items-center gap-1 shrink-0 font-mono text-[11px] px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                            item.status === 'suggested'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25 font-semibold'
                              : 'bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/75 border-black/10 dark:border-white/10'
                          }`}
                          title={
                            item.edited_by_mentor &&
                            item.ai_duration_minutes &&
                            item.ai_duration_minutes !== item.suggested_duration_minutes
                              ? `AI suggested: ${item.ai_duration_minutes}m`
                              : undefined
                          }
                        >
                          <Clock size={11} aria-hidden="true" />
                          {item.status === 'suggested'
                            ? `Suggested: ${item.suggested_duration_minutes}m`
                            : `${item.suggested_duration_minutes}m`}
                          {item.edited_by_mentor &&
                          item.ai_duration_minutes &&
                          item.ai_duration_minutes !== item.suggested_duration_minutes
                            ? ` (AI: ${item.ai_duration_minutes}m)`
                            : ''}
                        </span>
                      ) : null}

                      {(canEdit || (editable && isTranscriptLesson && onScheduleItem)) && (
                        <div className="flex items-center gap-1 shrink-0">
                          {onScheduleItem && (
                            <button
                              type="button"
                              onClick={() => onScheduleItem(item)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-600/25 cursor-pointer"
                              title="Schedule this session"
                              aria-label="Schedule this session"
                            >
                              <CalendarPlus size={12} />
                              <span>Schedule</span>
                            </button>
                          )}
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                className="p-1.5 rounded-lg text-black/55 dark:text-white/60 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                title="Edit this suggestion"
                                aria-label="Edit this suggestion"
                              >
                                <Pencil size={12} />
                              </button>
                              {item.edited_by_mentor && onResetItem && (
                                <button
                                  type="button"
                                  onClick={() => onResetItem(item)}
                                  className="p-1.5 rounded-lg text-black/55 dark:text-white/60 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                  title="Restore the AI suggestion"
                                  aria-label="Restore the AI suggestion"
                                >
                                  <RotateCcw size={12} />
                                </button>
                              )}
                              {onRemoveItem && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveItem(item)}
                                  className="p-1.5 rounded-lg text-black/55 dark:text-white/60 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                  title="Remove this suggestion"
                                  aria-label="Remove this suggestion"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => onCancelSession?.(item)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[11px] font-semibold shrink-0 cursor-pointer"
                          title="Cancel this session"
                          aria-label="Cancel this session"
                        >
                          <XCircle size={12} />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[13px] font-semibold text-black dark:text-white leading-snug">
                      {item.title}
                    </p>
                    {item.objective && (
                      <p className="text-xs text-black/65 dark:text-white/65 leading-relaxed">
                        {item.objective}
                      </p>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {editable && onRestoreItem && (plan.dismissed_items || []).length > 0 && (
        <div className="text-xs text-black/55 dark:text-white/60 flex flex-wrap items-center gap-1.5">
          <span>Removed suggestions:</span>
          {(plan.dismissed_items || []).map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => onRestoreItem(d.key)}
              className="flex items-center gap-1 rounded-full px-2.5 py-0.5 bg-black/5 dark:bg-white/10 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
              title="Restore this suggestion"
            >
              <RotateCcw size={11} /> {d.title}
            </button>
          ))}
        </div>
      )}
      {editable && (
        <p className="text-[11px] text-black/50 dark:text-white/50">
          Suggested sessions are AI-generated from skill gaps. Edit topics, objectives, or duration before scheduling.
        </p>
      )}
    </div>
  );
}

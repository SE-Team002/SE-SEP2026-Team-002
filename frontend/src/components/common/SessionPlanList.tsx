import { useState } from 'react';
import { CheckCircle2, CalendarClock, Sparkles, Pencil, Check, X, CalendarPlus, RotateCcw, Trash2, CalendarX } from 'lucide-react';
import type { SessionPlan, SessionPlanItem } from '@/api/mentorships';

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
  done: { icon: CheckCircle2, label: 'Done', className: 'text-emerald-500' },
  scheduled: { icon: CalendarClock, label: 'Scheduled', className: 'text-sky-500' },
  suggested: { icon: Sparkles, label: 'Suggested', className: 'text-amber-500' },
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
    <div className="space-y-2">
      <p className="text-[11px] text-black/55 dark:text-white/55">
        {plan.completed_sessions} of {plan.total_sessions} sessions done
        {plan.remaining_suggestions > 0 ? ` · ${plan.remaining_suggestions} suggested` : ''}
        {plan.target_role ? ` · towards ${plan.target_role}` : ''}
      </p>
      <ol className="space-y-1.5">
        {items.map((item) => {
          const style = STATUS_STYLE[item.status] || STATUS_STYLE.suggested;
          const Icon = style.icon;
          const canEdit = editable && item.status === 'suggested';
          const canCancel = editable && item.status === 'scheduled' && !!item.session_id && !!onCancelSession;
          const isEditing = canEdit && editingOrder === item.order;

          return (
            <li
              key={`${item.order}-${item.title}`}
              className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-start gap-2 text-xs"
            >
              <span className="font-mono text-[10px] text-black/40 dark:text-white/40 mt-0.5 w-4 shrink-0">
                {item.order}
              </span>
              <Icon size={13} className={`${style.className} mt-0.5 shrink-0`} aria-label={style.label} />

              {isEditing ? (
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder="Session topic"
                    className="input text-xs py-1"
                  />
                  <textarea
                    value={draft.objective}
                    onChange={(e) => setDraft((d) => ({ ...d, objective: e.target.value }))}
                    placeholder="Objective (optional)"
                    rows={2}
                    className="input text-xs py-1 resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-black/50 dark:text-white/50">Duration (min)</label>
                    <input
                      type="number"
                      min={15}
                      max={180}
                      value={draft.duration}
                      onChange={(e) => setDraft((d) => ({ ...d, duration: Number(e.target.value) }))}
                      className="input text-xs py-1 w-20"
                    />
                  </div>
                  {editError && <p className="text-[10px] text-red-500">{editError}</p>}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => saveEdit(item)}
                      disabled={saving}
                      className="btn-primary text-[10px] py-1 px-2 flex items-center gap-1"
                    >
                      <Check size={11} /> {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingOrder(null)}
                      className="btn-secondary text-[10px] py-1 px-2 flex items-center gap-1"
                    >
                      <X size={11} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {item.title}
                      {item.edited_by_mentor && (
                        <span
                          className="ml-1.5 align-middle text-[9px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400"
                          title={item.ai_title ? `AI suggested: ${item.ai_title}` : undefined}
                        >
                          Edited by mentor
                        </span>
                      )}
                    </p>
                    {item.objective && (
                      <p className="text-[11px] text-black/55 dark:text-white/55">{item.objective}</p>
                    )}
                  </div>
                  {item.suggested_duration_minutes ? (
                    <span className="ml-auto text-[10px] text-black/40 dark:text-white/40 shrink-0">
                      {item.suggested_duration_minutes}m
                    </span>
                  ) : null}
                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="p-1 rounded-md text-black/50 dark:text-white/50 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10"
                        title="Edit this suggestion"
                        aria-label="Edit this suggestion"
                      >
                        <Pencil size={12} />
                      </button>
                      {item.edited_by_mentor && onResetItem && (
                        <button
                          type="button"
                          onClick={() => onResetItem(item)}
                          className="p-1 rounded-md text-black/50 dark:text-white/50 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10"
                          title="Restore the AI suggestion"
                          aria-label="Restore the AI suggestion"
                        >
                          <RotateCcw size={12} />
                        </button>
                      )}
                      {onScheduleItem && (
                        <button
                          type="button"
                          onClick={() => onScheduleItem(item)}
                          className="p-1 rounded-md text-black/50 dark:text-white/50 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10"
                          title="Schedule this session"
                          aria-label="Schedule this session"
                        >
                          <CalendarPlus size={12} />
                        </button>
                      )}
                      {onRemoveItem && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item)}
                          className="p-1 rounded-md text-black/50 dark:text-white/50 hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10"
                          title="Remove this suggestion"
                          aria-label="Remove this suggestion"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => onCancelSession?.(item)}
                      className="p-1 rounded-md shrink-0 text-black/50 dark:text-white/50 hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10"
                      title="Cancel this session"
                      aria-label="Cancel this session"
                    >
                      <CalendarX size={12} />
                    </button>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {editable && onRestoreItem && (plan.dismissed_items || []).length > 0 && (
        <div className="text-[10px] text-black/50 dark:text-white/50 flex flex-wrap items-center gap-1.5">
          <span>Removed suggestions:</span>
          {(plan.dismissed_items || []).map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => onRestoreItem(d.key)}
              className="flex items-center gap-1 rounded-full px-2 py-0.5 bg-black/5 dark:bg-white/10 hover:text-emerald-600 dark:hover:text-emerald-400"
              title="Restore this suggestion"
            >
              <RotateCcw size={10} /> {d.title}
            </button>
          ))}
        </div>
      )}
      {editable && (
        <p className="text-[10px] text-black/40 dark:text-white/40">
          Suggested sessions are AI-generated. Edit the topic, objective or duration, then schedule when you are ready.
        </p>
      )}
    </div>
  );
}

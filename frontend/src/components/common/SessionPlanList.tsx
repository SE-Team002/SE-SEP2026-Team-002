import { useState } from 'react';
import { CheckCircle2, CalendarClock, Sparkles, Pencil, Check, X, CalendarPlus } from 'lucide-react';
import type { SessionPlan, SessionPlanItem } from '@/api/mentorships';

interface SessionPlanListProps {
  plan: SessionPlan;
  /** Optional cap on how many items to show. */
  limit?: number;
  /** Let the mentor edit and schedule AI-suggested sessions. */
  editable?: boolean;
  onUpdateItem?: (order: number, patch: Partial<SessionPlanItem>) => void;
  onScheduleItem?: (item: SessionPlanItem) => void;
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
  onScheduleItem,
}: SessionPlanListProps) {
  const [editingOrder, setEditingOrder] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>({ title: '', objective: '', duration: 45 });
  const items = limit ? plan.items.slice(0, limit) : plan.items;

  function startEdit(item: SessionPlanItem) {
    setEditingOrder(item.order);
    setDraft({
      title: item.title,
      objective: item.objective || '',
      duration: item.suggested_duration_minutes || 45,
    });
  }

  function saveEdit(item: SessionPlanItem) {
    const duration = Math.min(180, Math.max(15, Number(draft.duration) || 45));
    onUpdateItem?.(item.order, {
      title: draft.title.trim() || item.title,
      objective: draft.objective.trim(),
      suggested_duration_minutes: duration,
    });
    setEditingOrder(null);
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
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => saveEdit(item)}
                      className="btn-primary text-[10px] py-1 px-2 flex items-center gap-1"
                    >
                      <Check size={11} /> Save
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
                    <p className="font-semibold">{item.title}</p>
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
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {editable && (
        <p className="text-[10px] text-black/40 dark:text-white/40">
          Suggested sessions are AI-generated. Edit the topic, objective or duration, then schedule when you are ready.
        </p>
      )}
    </div>
  );
}

import { CheckCircle2, CalendarClock, Sparkles } from 'lucide-react';
import type { SessionPlan } from '@/api/mentorships';

interface SessionPlanListProps {
  plan: SessionPlan;
  /** Optional cap on how many items to show. */
  limit?: number;
}

const STATUS_STYLE = {
  done: { icon: CheckCircle2, label: 'Done', className: 'text-emerald-500' },
  scheduled: { icon: CalendarClock, label: 'Scheduled', className: 'text-sky-500' },
  suggested: { icon: Sparkles, label: 'Suggested', className: 'text-amber-500' },
} as const;

/** Ordered list of done, scheduled and suggested sessions for a mentorship. */
export default function SessionPlanList({ plan, limit }: SessionPlanListProps) {
  const items = limit ? plan.items.slice(0, limit) : plan.items;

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
          return (
            <li
              key={`${item.order}-${item.title}`}
              className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-start gap-2 text-xs"
            >
              <span className="font-mono text-[10px] text-black/40 dark:text-white/40 mt-0.5 w-4 shrink-0">
                {item.order}
              </span>
              <Icon size={13} className={`${style.className} mt-0.5 shrink-0`} aria-label={style.label} />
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
            </li>
          );
        })}
      </ol>
    </div>
  );
}

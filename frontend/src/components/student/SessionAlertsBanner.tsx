import { Bell, CalendarClock, CheckCircle2, X, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateTime } from '@/utils/format';
import type { StudentSessionAlert } from '@/utils/studentSessionAlerts';

interface SessionAlertsBannerProps {
  alerts: StudentSessionAlert[];
  onDismiss: (alert: StudentSessionAlert) => void;
  onDismissAll?: () => void;
}

function alertStyles(kind: StudentSessionAlert['kind']) {
  switch (kind) {
    case 'cancelled':
    case 'no_show':
      return {
        border: 'border-red-500/40 bg-red-500/10',
        pill: 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30',
        icon: <XCircle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />,
      };
    case 'rescheduled':
      return {
        border: 'border-amber-500/40 bg-amber-500/10',
        pill: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
        icon: <CalendarClock size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
      };
    default:
      return {
        border: 'border-emerald-500/35 bg-emerald-500/10',
        pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
        icon: <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
      };
  }
}

export default function SessionAlertsBanner({
  alerts,
  onDismiss,
  onDismissAll,
}: SessionAlertsBannerProps) {
  if (alerts.length === 0) return null;

  const hasUrgent = alerts.some((a) => a.kind === 'cancelled' || a.kind === 'no_show');
  const hasResched = alerts.some((a) => a.kind === 'rescheduled');
  const cardAccent = hasUrgent
    ? 'border-l-red-500'
    : hasResched
      ? 'border-l-amber-500'
      : 'border-l-emerald-500';

  return (
    <section
      aria-label="Session Updates & Notifications"
      className={`card p-4 border-l-4 ${cardAccent} space-y-2.5`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell
            size={14}
            className={
              hasUrgent
                ? 'text-red-600 dark:text-red-400'
                : hasResched
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }
          />
          <h2 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
            Session Updates ({alerts.length})
          </h2>
        </div>
        {alerts.length > 1 && onDismissAll && (
          <button
            type="button"
            onClick={onDismissAll}
            className="text-[11px] font-semibold text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white cursor-pointer"
          >
            Dismiss all
          </button>
        )}
      </div>

      <div className="space-y-2">
        {alerts.map((alert) => {
          const style = alertStyles(alert.kind);
          return (
            <div
              key={alert.id}
              className={`p-3 rounded-xl border ${style.border} flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 text-xs`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {style.icon}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${style.pill}`}>
                      {alert.title}
                    </span>
                    {alert.timestampIso && (
                      <span className="text-[10px] font-mono text-black/55 dark:text-white/55">
                        {formatDateTime(alert.timestampIso)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-black/85 dark:text-white/85 break-words leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <Link
                  to={alert.linkTo}
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  View
                </Link>
                <button
                  type="button"
                  onClick={() => onDismiss(alert)}
                  aria-label={`Dismiss ${alert.title}`}
                  title="Dismiss notification"
                  className="p-1 rounded-lg text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

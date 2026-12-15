interface ProgressArcCardProps {
  title: string;
  subtitle?: string;
  badgeText: string;
  percent: number;
  centerLabel: string;
  completedCount: number;
  totalCount: number;
}

/** Shared semi-circular SVG progress arc gauge used on student and mentor dashboards. */
export default function ProgressArcCard({
  title,
  subtitle,
  badgeText,
  percent,
  centerLabel,
  completedCount,
  totalCount,
}: ProgressArcCardProps) {
  const clampedPercent = Math.max(0, Math.min(100, percent));

  return (
    <div className="card p-5 flex flex-col items-center justify-between text-center h-full">
      <div className="w-full flex items-center justify-between mb-1 gap-2">
        <div className="text-left min-w-0">
          <h2 className="font-bold text-black dark:text-white text-sm">{title}</h2>
          {subtitle && (
            <p className="text-xs text-black/50 dark:text-white/50 truncate">{subtitle}</p>
          )}
        </div>
        <span className="badge-emerald text-[10px] whitespace-nowrap shrink-0">
          {badgeText}
        </span>
      </div>

      <div className="relative w-48 h-28 flex flex-col items-center justify-end my-2">
        <svg className="w-48 h-28" viewBox="0 0 200 110" aria-hidden="true">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="rgba(0, 0, 0, 0.08)"
            className="stroke-black/10 dark:stroke-white/10"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#059669"
            strokeWidth="20"
            strokeDasharray="251.2"
            strokeDashoffset={251.2 * (1 - clampedPercent / 100)}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute bottom-2 flex flex-col items-center">
          <span className="text-3xl font-black text-black dark:text-white leading-none">
            {clampedPercent}%
          </span>
          <span className="text-[10px] text-black/50 dark:text-white/50 font-bold tracking-wider mt-1 uppercase">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="w-full pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-center gap-4 text-[11px] text-black/60 dark:text-white/60">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          Completed ({completedCount})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
          Pending ({Math.max(0, totalCount - completedCount)})
        </span>
      </div>
    </div>
  );
}

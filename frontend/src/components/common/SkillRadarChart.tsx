import type { SkillRadarAxis } from '@/api/mentorships';

export interface SkillRadarChartAxis extends SkillRadarAxis {
  initial_score?: number;
}

interface SkillRadarChartProps {
  axes: SkillRadarChartAxis[];
  /** Rendered width/height in px; the chart is square. */
  size?: number;
  /** Max spokes to draw (keeps labels readable). */
  maxAxes?: number;
  /** Render the initial baseline polygon alongside final and desired skill sets. */
  showInitialComparison?: boolean;
}

const RINGS = [0.25, 0.5, 0.75, 1];
const SCALE_TICKS = [0.5, 1];
const STATUS_LABEL: Record<string, string> = {
  excellent: 'excellent',
  on_track: 'on track',
  needs_attention: 'needs attention',
};

function splitSkillLines(label: string): string[] {
  if (label.length > 13 && label.includes(' ')) {
    const words = label.split(/\s+/);
    const mid = Math.ceil(words.length / 2);
    const line1 = words.slice(0, mid).join(' ');
    const line2 = words.slice(mid).join(' ');
    return [line1, line2.length > 18 ? `${line2.slice(0, 17)}…` : line2];
  }
  return [label.length > 18 ? `${label.slice(0, 17)}…` : label];
}

/**
 * Spider / radar chart of a mentee's current skill set vs. desired skill set.
 */
export default function SkillRadarChart({
  axes,
  size = 260,
  maxAxes = 8,
  showInitialComparison = false,
}: SkillRadarChartProps) {
  const spokes = axes.slice(0, maxAxes);
  if (spokes.length < 3) return null;

  const hasInitialSeries =
    showInitialComparison && spokes.some((a) => typeof a.initial_score === 'number');

  const viewWidth = 396;
  const viewHeight = 344;
  const centerX = viewWidth / 2;
  const centerY = viewHeight / 2;
  const radius = 94;
  const angleFor = (i: number) => (Math.PI * 2 * i) / spokes.length - Math.PI / 2;
  const point = (i: number, value: number) => {
    const a = angleFor(i);
    const r = radius * Math.max(0, Math.min(1, value));
    return [centerX + r * Math.cos(a), centerY + r * Math.sin(a)];
  };
  const polygon = (values: number[]) => values.map((v, i) => point(i, v).join(',')).join(' ');
  const tickAngle = (-126 * Math.PI) / 180;

  const initial = hasInitialSeries
    ? polygon(spokes.map((a) => a.initial_score ?? 0.1))
    : '';
  const current = polygon(spokes.map((a) => a.current_score));
  const target = polygon(spokes.map((a) => a.target_score));

  const currentFill = hasInitialSeries ? 'rgba(16, 185, 129, 0.28)' : 'rgba(245, 158, 11, 0.30)';
  const currentStrokeClass = hasInitialSeries
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-amber-600 dark:text-amber-400';
  const currentDotClass = hasInitialSeries
    ? 'fill-emerald-600 dark:fill-emerald-400'
    : 'fill-amber-500 dark:fill-amber-400';

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <svg
        width={size}
        height={Math.round((size * viewHeight) / viewWidth)}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        role="img"
        aria-label={
          hasInitialSeries
            ? 'Skill radar chart comparing initial skill set, final skill set, and desired skill set'
            : 'Skill radar chart comparing current skill set against desired skill set'
        }
        className="w-full max-w-full h-auto overflow-visible"
      >
        {RINGS.map((ring) => (
          <polygon
            key={ring}
            points={polygon(spokes.map(() => ring))}
            fill="none"
            stroke="currentColor"
            strokeWidth={ring === 1 ? '1.25' : '0.9'}
            className={ring === 1 ? 'text-black/25 dark:text-white/25' : 'text-black/15 dark:text-white/15'}
          />
        ))}
        {spokes.map((_, i) => {
          const [x, y] = point(i, 1);
          return (
            <line
              key={i}
              x1={centerX}
              y1={centerY}
              x2={x}
              y2={y}
              stroke="currentColor"
              strokeWidth="1"
              className="text-black/15 dark:text-white/15"
            />
          );
        })}

        {SCALE_TICKS.map((ring) => {
          const tx = centerX + Math.cos(tickAngle) * (radius * ring) - 4;
          const ty = centerY + Math.sin(tickAngle) * (radius * ring) - 3;
          return (
            <text
              key={ring}
              x={tx}
              y={ty}
              textAnchor="end"
              fontSize="10"
              fontWeight="600"
              fontFamily="monospace"
              fill="currentColor"
              className="text-black/45 dark:text-white/50"
            >
              {Math.round(ring * 100)}%
            </text>
          );
        })}

        <polygon
          points={target}
          fill="rgba(20, 184, 166, 0.14)"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 3"
          strokeLinejoin="round"
          className="text-teal-600 dark:text-teal-300"
        />
        {hasInitialSeries && (
          <polygon
            points={initial}
            fill="rgba(245, 158, 11, 0.16)"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeDasharray="3 2"
            className="text-amber-600 dark:text-amber-400"
          />
        )}
        <polygon
          points={current}
          fill={currentFill}
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
          className={currentStrokeClass}
        />

        {spokes.map((axis, i) => {
          const [tx, ty] = point(i, axis.target_score);
          const [cxPt, cyPt] = point(i, axis.current_score);
          const evidence = axis.evidence || {};
          const status = evidence.latest_status
            ? STATUS_LABEL[evidence.latest_status] || evidence.latest_status
            : null;
          const detail = [
            hasInitialSeries && typeof axis.initial_score === 'number'
              ? `Initial Skill Set: ${Math.round(axis.initial_score * 100)}%`
              : null,
            `${hasInitialSeries ? 'Final Skill Set' : 'Current Skill Set'}: ${Math.round(axis.current_score * 100)}%`,
            `Desired Skill Set: ${Math.round(axis.target_score * 100)}%`,
            evidence.sessions_completed ? `${evidence.sessions_completed} session(s)` : null,
            evidence.tasks_completed ? `${evidence.tasks_completed} task(s) done` : null,
            status ? `latest report: ${status}` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <g key={axis.skill}>
              <title>{`${axis.skill} — ${detail}`}</title>
              <circle
                cx={tx}
                cy={ty}
                r="3.2"
                className="fill-teal-600 dark:fill-teal-300"
              />
              <circle cx={cxPt} cy={cyPt} r="4" className={currentDotClass} />
            </g>
          );
        })}

        {spokes.map((axis, i) => {
          const a = angleFor(i);
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const lx = centerX + (radius + 17) * cos;
          const ly = centerY + (radius + 17) * sin;
          const anchor = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';
          const lines = splitSkillLines(axis.skill);
          return (
            <text
              key={axis.skill}
              x={lx}
              y={ly - (lines.length > 1 ? 6 : 0)}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize="12"
              fontWeight="600"
              fill="currentColor"
              className="text-black/85 dark:text-white/90"
            >
              <title>{axis.skill}</title>
              {lines.map((line, lineIdx) => (
                <tspan key={lineIdx} x={lx} dy={lineIdx === 0 ? 0 : '1.18em'}>
                  {line}
                </tspan>
              ))}
            </text>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-medium text-black/75 dark:text-white/80">
        {hasInitialSeries && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-dashed border-amber-600 dark:border-amber-400" />
            Initial Skill Set
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2.5 h-2.5 rounded-sm border ${
              hasInitialSeries
                ? 'bg-emerald-500/45 border-emerald-600 dark:border-emerald-400'
                : 'bg-amber-500/45 border-amber-600 dark:border-amber-400'
            }`}
          />
          {hasInitialSeries ? 'Final Skill Set' : 'Current Skill Set'}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 border-t-2 border-dashed border-teal-600 dark:border-teal-300" />
          Desired Skill Set
        </span>
      </div>
    </div>
  );
}

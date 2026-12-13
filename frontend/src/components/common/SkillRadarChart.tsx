import type { SkillRadarAxis } from '@/api/mentorships';

interface SkillRadarChartProps {
  axes: SkillRadarAxis[];
  /** Rendered width/height in px; the chart is square. */
  size?: number;
  /** Max spokes to draw (keeps labels readable). */
  maxAxes?: number;
}

const RINGS = [0.25, 0.5, 0.75, 1];
const STATUS_LABEL: Record<string, string> = {
  excellent: 'excellent',
  on_track: 'on track',
  needs_attention: 'needs attention',
};

function shorten(label: string, max = 13) {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

/**
 * Spider / radar chart of a mentee's skills: the filled shape is the current
 * evidence-based score, the dashed outline is where they are heading.
 */
export default function SkillRadarChart({ axes, size = 220, maxAxes = 8 }: SkillRadarChartProps) {
  const spokes = axes.slice(0, maxAxes);
  if (spokes.length < 3) return null;

  // Wide viewBox so long skill labels on the left/right spokes are not clipped.
  const view = 320;
  const center = view / 2;
  const radius = 84;
  const angleFor = (i: number) => (Math.PI * 2 * i) / spokes.length - Math.PI / 2;
  const point = (i: number, value: number) => {
    const a = angleFor(i);
    const r = radius * Math.max(0, Math.min(1, value));
    return [center + r * Math.cos(a), center + r * Math.sin(a)];
  };
  const polygon = (values: number[]) => values.map((v, i) => point(i, v).join(',')).join(' ');

  const current = polygon(spokes.map((a) => a.current_score));
  const target = polygon(spokes.map((a) => a.target_score));

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${view} ${view}`}
        role="img"
        aria-label="Skill radar chart showing current progress against target for each skill"
        className="max-w-full h-auto"
      >
        {RINGS.map((ring) => (
          <polygon
            key={ring}
            points={polygon(spokes.map(() => ring))}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-black/10 dark:text-white/10"
          />
        ))}
        {spokes.map((_, i) => {
          const [x, y] = point(i, 1);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke="currentColor"
              strokeWidth="1"
              className="text-black/10 dark:text-white/10"
            />
          );
        })}

        <polygon
          points={target}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          className="text-black/35 dark:text-white/35"
        />
        <polygon
          points={current}
          fill="currentColor"
          fillOpacity="0.25"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          className="text-emerald-500"
        />

        {spokes.map((axis, i) => {
          const [x, y] = point(i, axis.current_score);
          const evidence = axis.evidence || {};
          const status = evidence.latest_status ? STATUS_LABEL[evidence.latest_status] || evidence.latest_status : null;
          const detail = [
            `${Math.round(axis.current_score * 100)}% of ${Math.round(axis.target_score * 100)}%`,
            evidence.sessions_completed ? `${evidence.sessions_completed} session(s)` : null,
            evidence.tasks_completed ? `${evidence.tasks_completed} task(s) done` : null,
            status ? `latest report: ${status}` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <circle key={axis.skill} cx={x} cy={y} r="3" className="fill-emerald-500">
              <title>{`${axis.skill}: ${detail}`}</title>
            </circle>
          );
        })}

        {spokes.map((axis, i) => {
          const a = angleFor(i);
          const lx = center + (radius + 12) * Math.cos(a);
          const ly = center + (radius + 12) * Math.sin(a);
          const cos = Math.cos(a);
          const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end';
          return (
            <text
              key={axis.skill}
              x={lx}
              y={ly}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize="11"
              fill="currentColor"
              className="text-black/70 dark:text-white/70"
            >
              <title>{axis.skill}</title>
              {shorten(axis.skill)}
            </text>
          );
        })}
      </svg>
      <div className="flex items-center gap-3 text-[10px] text-black/55 dark:text-white/55">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/60 border border-emerald-500" /> Current
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 border-t border-dashed border-black/40 dark:border-white/40" /> Target
        </span>
      </div>
    </div>
  );
}

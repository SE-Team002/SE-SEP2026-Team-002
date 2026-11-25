import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  Maximize2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { mentorsApi, type SkillBridgeAxis, type SkillBridgeData } from '@/api/mentors';

interface SkillBridgeCardProps {
  perspective: 'student' | 'mentor';
  relationshipId?: string;
  onSessionBooked?: () => void;
}

const DEFAULT_AXES: SkillBridgeAxis[] = [
  { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.82 },
  { skill: 'SQL', tier: 'shared_core', target_score: 0.85, current_score: 0.78 },
  { skill: 'ML Modeling', tier: 'in_progress', target_score: 0.94, current_score: 0.48 },
  { skill: 'System Design', tier: 'target_gaps', target_score: 0.95, current_score: 0.16 },
  { skill: 'Career Prep', tier: 'target_gaps', target_score: 0.9, current_score: 0.2 },
];

function defaultTomorrowLocal(): string {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  dt.setHours(18, 0, 0, 0);
  const offset = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - offset).toISOString().slice(0, 16);
}

interface SpiderRadarChartProps {
  axes: SkillBridgeAxis[];
  variant: 'compact' | 'expanded';
  selectedSkill: string | null;
  onSelectSkill?: (skill: string) => void;
  mentorLabel?: string;
  studentLabel?: string;
}

function SpiderRadarChart({
  axes,
  variant,
  selectedSkill,
  onSelectSkill,
  mentorLabel = 'Target Mentor Stack',
  studentLabel = 'Verified Readiness',
}: SpiderRadarChartProps) {
  const isCompact = variant === 'compact';
  const width = isCompact ? 420 : 540;
  const height = isCompact ? 265 : 420;
  const cx = width / 2;
  const cy = isCompact ? 130 : 204;
  const radius = isCompact ? 78 : 136;
  const labelOffset = isCompact ? 13 : 18;
  const rings = [0.2, 0.4, 0.6, 0.8, 1.0];

  const spokeCount = Math.max(3, axes.length);
  const startAngle = -Math.PI / 2;

  const geometry = useMemo(() => {
    const step = (Math.PI * 2) / spokeCount;
    return axes.map((axis, idx) => {
      const angle = startAngle + idx * step;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const outerX = cx + cos * radius;
      const outerY = cy + sin * radius;

      const tScore = Math.max(0.05, Math.min(1, axis.target_score));
      const cScore = Math.max(0.05, Math.min(1, axis.current_score));

      const targetX = cx + cos * radius * tScore;
      const targetY = cy + sin * radius * tScore;
      const currentX = cx + cos * radius * cScore;
      const currentY = cy + sin * radius * cScore;

      const lx = cx + cos * (radius + labelOffset);
      const ly = cy + sin * (radius + labelOffset);

      const textAnchor: 'start' | 'end' | 'middle' =
        cos > 0.22 ? 'start' : cos < -0.22 ? 'end' : 'middle';
      const dy = sin > 0.6 ? '0.85em' : sin < -0.6 ? '-0.2em' : '0.35em';

      return {
        axis,
        outerX,
        outerY,
        targetX,
        targetY,
        currentX,
        currentY,
        lx,
        ly,
        textAnchor,
        dy,
      };
    });
  }, [axes, spokeCount, startAngle, cx, cy, radius, labelOffset]);

  const targetPoints = geometry.map((g) => `${g.targetX},${g.targetY}`).join(' ');
  const currentPoints = geometry.map((g) => `${g.currentX},${g.currentY}`).join(' ');
  const tickAngle = (-128 * Math.PI) / 180;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none overflow-visible"
        role="img"
        aria-label="Skill-Bridge two-series spider radar chart"
      >
        {/* Outer ring over emerald gradient */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="rgba(255, 255, 255, 0.04)"
          stroke="rgba(167, 243, 208, 0.5)"
          strokeWidth={1.1}
        />

        {/* Concentric web rings (0.2 .. 0.8) */}
        {rings.slice(0, -1).map((level) => (
          <circle
            key={level}
            cx={cx}
            cy={cy}
            r={radius * level}
            fill="none"
            stroke="rgba(209, 250, 229, 0.25)"
            strokeWidth={0.8}
          />
        ))}

        {/* Radial spokes */}
        {geometry.map((g) => {
          const isFocused = selectedSkill === g.axis.skill;
          return (
            <line
              key={g.axis.skill}
              x1={cx}
              y1={cy}
              x2={g.outerX}
              y2={g.outerY}
              stroke={isFocused ? '#fde047' : 'rgba(255, 255, 255, 0.22)'}
              strokeWidth={isFocused ? 1.7 : 0.8}
            />
          );
        })}

        {/* Scale ring numeric labels along top-left spoke in expanded view */}
        {!isCompact &&
          [0.4, 0.6, 0.8, 1.0].map((val) => {
            const tx = cx + Math.cos(tickAngle) * (radius * val) - 4;
            const ty = cy + Math.sin(tickAngle) * (radius * val) - 3;
            return (
              <text
                key={val}
                x={tx}
                y={ty}
                textAnchor="end"
                fontSize={9}
                fill="rgba(255, 255, 255, 0.72)"
                fontFamily="monospace"
              >
                {val.toFixed(1)}
              </text>
            );
          })}

        {/* Outer Polygon: Target / Mentor Stack (Luminous Aqua-Teal — complements Emerald) */}
        <polygon
          points={targetPoints}
          fill="rgba(94, 234, 212, 0.22)"
          stroke="#5eead4"
          strokeWidth={isCompact ? 1.6 : 2}
          strokeLinejoin="round"
        />

        {/* Inner Polygon: Observed / Verified Readiness (Warm Gold-Amber — luxury emerald pairing) */}
        <polygon
          points={currentPoints}
          fill="rgba(251, 191, 36, 0.36)"
          stroke="#fbbf24"
          strokeWidth={isCompact ? 1.6 : 2}
          strokeLinejoin="round"
        />

        {/* Vertex dots + clickable spoke targets */}
        {geometry.map((g) => {
          const isFocused = selectedSkill === g.axis.skill;
          return (
            <g
              key={`pts-${g.axis.skill}`}
              onClick={
                onSelectSkill
                  ? (e) => {
                      e.stopPropagation();
                      onSelectSkill(g.axis.skill);
                    }
                  : undefined
              }
              className={onSelectSkill ? 'cursor-pointer' : undefined}
            >
              <title>{`${g.axis.skill} — Verified: ${Math.round(
                g.axis.current_score * 100
              )}% • Target: ${Math.round(g.axis.target_score * 100)}%`}</title>

              <circle
                cx={g.targetX}
                cy={g.targetY}
                r={isCompact ? 2.6 : isFocused ? 4.5 : 3.4}
                fill="#5eead4"
                stroke="#064e3b"
                strokeWidth={1}
              />
              <rect
                x={g.currentX - (isCompact ? 2.2 : isFocused ? 4 : 3)}
                y={g.currentY - (isCompact ? 2.2 : isFocused ? 4 : 3)}
                width={isCompact ? 4.4 : isFocused ? 8 : 6}
                height={isCompact ? 4.4 : isFocused ? 8 : 6}
                rx={1}
                fill="#fbbf24"
                stroke="#064e3b"
                strokeWidth={1}
              />

              {/* Outside radial skill labels */}
              <text
                x={g.lx}
                y={g.ly}
                dy={g.dy}
                textAnchor={g.textAnchor}
                fontSize={isCompact ? 10 : 11.5}
                fontWeight={isFocused ? 700 : 500}
                fill={isFocused ? '#fde047' : 'rgba(255, 255, 255, 0.94)'}
              >
                {isCompact && g.axis.skill.length > 16
                  ? `${g.axis.skill.slice(0, 15)}…`
                  : g.axis.skill}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Bordered Emerald-Glass Legend Card */}
      <div
        className={`inline-flex flex-col gap-1 rounded-lg border border-white/20 bg-emerald-950/65 backdrop-blur-xs shadow-xs ${
          isCompact
            ? 'px-2 py-1 text-[9.5px] mt-1'
            : 'px-3 py-1.5 text-[11px] sm:absolute sm:bottom-1 sm:right-2'
        }`}
      >
        <div className="flex items-center gap-2 text-white/90 font-medium">
          <span className="inline-flex items-center">
            <span className="w-3 h-0.5 bg-teal-300 inline-block" />
            <span className="w-1.5 h-1.5 rounded-full bg-teal-300 -ml-2" />
          </span>
          <span>{mentorLabel}</span>
        </div>
        <div className="flex items-center gap-2 text-white/90 font-medium">
          <span className="inline-flex items-center">
            <span className="w-3 h-0.5 bg-amber-400 inline-block" />
            <span className="w-1.5 h-1.5 bg-amber-400 -ml-2 inline-block" />
          </span>
          <span>{studentLabel}</span>
        </div>
      </div>
    </div>
  );
}

function EmeraldSineBackdrop() {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
      viewBox="0 0 300 200"
      preserveAspectRatio="none"
    >
      <path d="M0,60 Q75,30 150,60 T300,60" fill="none" stroke="#a7f3d0" strokeWidth="2" />
      <path d="M0,100 Q75,70 150,100 T300,100" fill="none" stroke="#a7f3d0" strokeWidth="2" />
      <path d="M0,140 Q75,110 150,140 T300,140" fill="none" stroke="#a7f3d0" strokeWidth="2" />
      <path d="M0,180 Q75,150 150,180 T300,180" fill="none" stroke="#a7f3d0" strokeWidth="2" />
    </svg>
  );
}

export default function SkillBridgeCard({
  perspective,
  relationshipId,
  onSessionBooked,
}: SkillBridgeCardProps) {
  const [data, setData] = useState<SkillBridgeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [showAgenda, setShowAgenda] = useState(false);

  // Embedded Session Booking state inside the Pop-Out modal
  const [bookingMode, setBookingMode] = useState(false);
  const [bookTopic, setBookTopic] = useState('');
  const [bookDate, setBookDate] = useState(defaultTomorrowLocal);
  const [bookDuration, setBookDuration] = useState('45');
  const [bookNotes, setBookNotes] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [bookedToast, setBookedToast] = useState<string | null>(null);

  const loadBridge = useCallback(async () => {
    try {
      setLoading(true);
      const validRel =
        relationshipId && relationshipId.includes('-') && relationshipId.length >= 30
          ? relationshipId
          : undefined;
      const res = await mentorsApi.getSkillBridge(validRel);
      setData(res);
      setSelectedSkill(null);
    } catch (err) {
      console.warn('Could not load Skill-Bridge data', err);
    } finally {
      setLoading(false);
    }
  }, [relationshipId]);

  useEffect(() => {
    loadBridge();
  }, [loadBridge]);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
        setBookingMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  const axes = useMemo<SkillBridgeAxis[]>(() => {
    if (data?.axes && data.axes.length >= 3) return data.axes;
    return DEFAULT_AXES;
  }, [data?.axes]);

  const selectedAxis = useMemo(
    () => (selectedSkill ? axes.find((a) => a.skill === selectedSkill) || null : null),
    [axes, selectedSkill]
  );

  const activeGapSelection =
    selectedSkill && data?.rings.target_gaps.includes(selectedSkill) ? selectedSkill : null;

  const displayTopic = useMemo(() => {
    if (!data?.next_topic) return null;
    if (activeGapSelection) {
      return {
        ...data.next_topic,
        title: `Bridge Skill Gap: ${activeGapSelection}`,
        focus_skill: activeGapSelection,
        reason: data.paired
          ? `Focused ${data.target_role} deep-dive on ${activeGapSelection} with ${
              perspective === 'mentor' ? data.student_name : data.mentor_name
            }.`
          : `Prioritizes missing ${data.target_role} competency (${activeGapSelection}).`,
        agenda: [
          `Clarify current foundations and blockers in ${activeGapSelection} (10m)`,
          `Applied walkthrough of ${activeGapSelection} for ${data.target_role} (25m)`,
          `Define a concrete ${activeGapSelection} milestone before next sync (10m)`,
        ],
      };
    }
    return data.next_topic;
  }, [data, activeGapSelection, perspective]);

  function openPopOut(skill?: string) {
    if (skill) setSelectedSkill(skill);
    setBookingMode(false);
    setBookError(null);
    setIsExpanded(true);
  }

  function startBookingFlow() {
    if (!displayTopic) return;
    setBookTopic(displayTopic.title);
    setBookDate(defaultTomorrowLocal());
    setBookDuration(String(displayTopic.suggested_duration_minutes || 45));
    setBookNotes(displayTopic.agenda.map((item, i) => `${i + 1}. ${item}`).join('\n'));
    setBookError(null);
    setBookingMode(true);
  }

  async function handleConfirmBook(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.relationship_id || !bookTopic.trim() || !bookDate) return;
    setBooking(true);
    setBookError(null);
    try {
      await mentorsApi.createSession(data.relationship_id, {
        topic: bookTopic.trim(),
        scheduled_at: new Date(bookDate).toISOString(),
        duration_minutes: Number(bookDuration) || 45,
        notes: bookNotes.trim() || undefined,
      });
      setBookingMode(false);
      setBookedToast('Session booked on topic');
      setTimeout(() => setBookedToast(null), 3500);
      await loadBridge();
      onSessionBooked?.();
    } catch (err: any) {
      setBookError(
        err?.response?.data?.message || err?.message || 'Could not schedule session.'
      );
    } finally {
      setBooking(false);
    }
  }

  const alignPct = data?.alignment_percent ?? 0;

  return (
    <>
      {/* ══ Original Dark-Emerald Time-Tracker Box with Spider Radar (Click to Pop Out) ══ */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => openPopOut()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPopOut();
          }
        }}
        className="tracker-card rounded-2xl p-5 bg-gradient-to-br from-emerald-950 via-zinc-950 to-black border border-emerald-500/40 text-white flex flex-col justify-between relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)] hover-lift cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-400/60"
        aria-label="Open interactive Skill-Bridge Radar"
      >
        <EmeraldSineBackdrop />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-white/80 block truncate">
              {perspective === 'mentor' ? 'Mentee Skill-Bridge' : 'Skill-Bridge Radar'}
            </span>
            <p className="text-[10px] text-emerald-300 font-mono truncate mt-0.5">
              {data?.paired
                ? perspective === 'mentor'
                  ? `${data.student_name} • ${data.target_role}`
                  : `${data.target_role} • ${data.mentor_name}`
                : data?.target_role || 'Skill Coverage Comparison'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="badge-emerald text-[9px] py-0 px-2 font-mono whitespace-nowrap">
              {loading ? '…' : `${alignPct}% Aligned`}
            </span>
            <Maximize2
              size={13}
              className="text-white/70 group-hover:text-emerald-300 transition-colors"
            />
          </div>
        </div>

        {/* Spider / Radar Polygon Chart */}
        <div className="relative z-10 my-2 flex-1 flex flex-col justify-center">
          {loading && !data ? (
            <div className="h-44 flex items-center justify-center text-emerald-300">
              <Loader2 size={22} className="animate-spin" />
            </div>
          ) : (
            <SpiderRadarChart
              axes={axes}
              variant="compact"
              selectedSkill={selectedSkill}
              onSelectSkill={(skill) => openPopOut(skill)}
              mentorLabel={perspective === 'mentor' ? 'Mentor Benchmark' : 'Target Stack'}
              studentLabel={perspective === 'mentor' ? 'Mentee Readiness' : 'Your Readiness'}
            />
          )}
        </div>

        {/* Concise Footer Cue */}
        <div className="relative z-10 pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-white/80 truncate flex items-center gap-1 min-w-0">
            <Sparkles size={11} className="text-emerald-300 shrink-0" />
            <span className="truncate">
              {displayTopic ? displayTopic.title : 'Click to inspect skill gaps'}
            </span>
          </span>
          <span className="text-emerald-300 font-bold shrink-0 inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
            Pop out <ArrowUpRight size={12} />
          </span>
        </div>
      </div>

      {/* ══ Popped-Out Interactive Spider Radar Modal ══ */}
      {isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Skill-Bridge Radar Details"
          onClick={() => {
            setIsExpanded(false);
            setBookingMode(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xl p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-4xl p-6 relative shadow-2xl text-black dark:text-white my-auto space-y-5"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pr-8 pb-4 border-b border-black/10 dark:border-white/10">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold tracking-tight text-black dark:text-white">
                    {perspective === 'mentor'
                      ? 'Mentee Skill-Bridge & Coverage Radar'
                      : 'Theoretical Target vs Verified Readiness'}
                  </h2>
                  <span className="badge-emerald text-xs font-mono">
                    {alignPct}% Aligned
                  </span>
                </div>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                  {data?.paired
                    ? `${data.student_name} (${data.target_role}) compared against ${data.mentor_name}'s alumni stack. Click any spoke or vertex to focus.`
                    : `Comparing your current skills against the ${data?.target_role || 'Target'} alumni benchmark.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setBookingMode(false);
                }}
                className="absolute right-5 top-5 w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer"
                aria-label="Close expanded radar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Expanded Emerald Box with High-Precision Spider Radar Chart */}
              <div className="tracker-card lg:col-span-7 rounded-2xl p-4 border border-emerald-500/40 text-white relative overflow-hidden">
                <EmeraldSineBackdrop />
                <div className="relative z-10">
                  <SpiderRadarChart
                    axes={axes}
                    variant="expanded"
                    selectedSkill={selectedSkill}
                    onSelectSkill={(skill) => {
                      setSelectedSkill((prev) => (prev === skill ? null : skill));
                      setBookingMode(false);
                    }}
                    mentorLabel={perspective === 'mentor' ? 'Mentor Target Coverage' : 'Target Mentor Stack'}
                    studentLabel={perspective === 'mentor' ? 'Mentee Verified Coverage' : 'Verified Readiness'}
                  />
                  <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                    Aqua-teal area marks full target competency across {axes.length} domain spokes; warm gold area marks verified readiness from profile overlap and mutually confirmed sessions.
                  </p>
                </div>
              </div>

              {/* RIGHT: Interactive Spoke Inspector, Next Topic & Inline Booking */}
              <div className="lg:col-span-5 space-y-4">
                {bookingMode && data?.relationship_id ? (
                  <form onSubmit={handleConfirmBook} className="space-y-3 text-xs p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-black dark:text-white">
                        Schedule Topic Session
                      </span>
                      <button
                        type="button"
                        onClick={() => setBookingMode(false)}
                        className="text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
                      >
                        Back
                      </button>
                    </div>

                    <div>
                      <label className="label">Session Topic *</label>
                      <input
                        type="text"
                        required
                        value={bookTopic}
                        onChange={(e) => setBookTopic(e.target.value)}
                        className="input"
                      />
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="label">Date &amp; Time *</label>
                        <input
                          type="datetime-local"
                          required
                          value={bookDate}
                          onChange={(e) => setBookDate(e.target.value)}
                          className="input font-mono w-full"
                        />
                      </div>
                      <div>
                        <label className="label">Duration (mins)</label>
                        <input
                          type="number"
                          min={15}
                          max={480}
                          value={bookDuration}
                          onChange={(e) => setBookDuration(e.target.value)}
                          className="input font-mono w-28"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label">Synthesized Agenda Notes</label>
                      <textarea
                        rows={3}
                        value={bookNotes}
                        onChange={(e) => setBookNotes(e.target.value)}
                        className="input resize-none"
                      />
                    </div>

                    {bookError && (
                      <div className="p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-300 text-xs">
                        {bookError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={booking}
                      className="btn-primary w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {booking ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <CalendarPlus size={13} />
                      )}
                      <span>{booking ? 'Scheduling…' : 'Confirm Session'}</span>
                    </button>
                  </form>
                ) : (
                  <>
                    {/* Selected Spoke Readout */}
                    {selectedAxis && (
                      <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-black dark:text-white text-sm">
                            {selectedAxis.skill}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedSkill(null)}
                            className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer hover:underline"
                          >
                            <RotateCcw size={10} /> Reset
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300">
                            Readiness: <strong>{Math.round(selectedAxis.current_score * 100)}%</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-700 dark:text-teal-300">
                            Target: <strong>{Math.round(selectedAxis.target_score * 100)}%</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Clickable Skill Spokes */}
                    {data && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                          Skill Spokes ({data.counts.target_gaps} Gaps • {data.counts.in_progress} Active • {data.counts.shared_core + data.counts.bridged} Core)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {axes.map((ax) => {
                            const isSelected = selectedSkill === ax.skill;
                            const isGap = ax.tier === 'target_gaps';
                            const isActive = ax.tier === 'in_progress';
                            return (
                              <button
                                key={ax.skill}
                                type="button"
                                onClick={() =>
                                  setSelectedSkill((prev) => (prev === ax.skill ? null : ax.skill))
                                }
                                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white border-emerald-500 font-bold'
                                    : isGap
                                    ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                                    : isActive
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                    : 'bg-teal-500/10 text-teal-800 dark:text-teal-300 border-teal-500/30 hover:bg-teal-500/20'
                                }`}
                              >
                                {isGap ? `+ ${ax.skill}` : ax.skill}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Next Recommended Topic Box */}
                    {displayTopic && (
                      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            <Sparkles size={12} /> Next Recommended Topic
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAgenda((prev) => !prev)}
                            className="text-xs font-semibold text-black/70 dark:text-white/75 hover:text-black dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Agenda</span>
                            {showAgenda ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                        </div>

                        <div>
                          <p className="text-sm font-bold text-black dark:text-white leading-snug">
                            {displayTopic.title}
                          </p>
                          <p className="text-xs text-black/70 dark:text-white/70 mt-1 leading-relaxed">
                            {displayTopic.reason}
                          </p>
                        </div>

                        {showAgenda && (
                          <ul className="space-y-1.5 pt-2 border-t border-emerald-500/20 text-xs text-black/80 dark:text-white/85">
                            {displayTopic.agenda.map((step, i) => (
                              <li key={i}>
                                {i + 1}. {step}
                              </li>
                            ))}
                          </ul>
                        )}

                        {bookedToast ? (
                          <div className="w-full py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                            <CheckCircle2 size={14} />
                            <span>{bookedToast}</span>
                          </div>
                        ) : data?.paired && data.relationship_id ? (
                          <button
                            type="button"
                            onClick={startBookingFlow}
                            className="btn-primary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CalendarPlus size={14} />
                            <span>
                              {activeGapSelection
                                ? `Book Sync: ${activeGapSelection}`
                                : 'Schedule Recommended Topic'}
                            </span>
                          </button>
                        ) : perspective === 'student' ? (
                          <Link
                            to={
                              displayTopic.focus_skill
                                ? `/dashboard/student/discover?skill=${encodeURIComponent(
                                    displayTopic.focus_skill
                                  )}`
                                : '/dashboard/student/discover'
                            }
                            className="btn-primary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <Compass size={14} />
                            <span>
                              {displayTopic.focus_skill
                                ? `Find Mentor for ${displayTopic.focus_skill}`
                                : 'Find Aligned Mentor'}
                            </span>
                          </Link>
                        ) : (
                          <Link
                            to="/dashboard/mentor/requests"
                            className="btn-primary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <Compass size={14} />
                            <span>Review Allotment Requests</span>
                          </Link>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

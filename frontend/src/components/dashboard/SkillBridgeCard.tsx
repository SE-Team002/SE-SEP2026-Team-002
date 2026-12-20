import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  FileText,
  Loader2,
  Maximize2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SkillBridgeResponse,
  type SkillRadarAxis,
} from '@/api/mentorships';
import MenteeTranscriptModal from '@/components/mentor/MenteeTranscriptModal';
import { useDialogModal } from '@/hooks/useDialogModal';
import { formatSuggestedDuration } from '@/utils/format';
import {
  extractLatestTranscript,
  TRANSCRIPT_EVENT,
  type MenteeTranscriptMilestoneSuggestion,
  type MenteeTranscriptRecord,
} from '@/utils/menteeTranscript';
import {
  computeDynamicSkillBridge,
  getSessionCompletionSummary,
  type SkillEvolutionAxis,
} from '@/utils/mentorshipReport';

interface SkillBridgeCardProps {
  perspective: 'student' | 'mentor';
  relationshipId?: string;
  initialData?: SkillBridgeResponse | null;
  sessions?: MentorshipSessionItem[];
  progressEntries?: ProgressEntry[];
  transcript?: MenteeTranscriptRecord | null;
  isNewMentee?: boolean;
  guidanceDomains?: string[];
  refreshKey?: number;
  totalSessionsCount?: number;
  completedSessionsCount?: number;
  reportAlreadySent?: boolean;
  onSessionBooked?: () => void;
  onSendReport?: () => void;
  onOpenTranscriptModal?: () => void;
  onTranscriptSaved?: (record: MenteeTranscriptRecord) => void | Promise<void>;
  onAllotMilestone?: (milestone: MenteeTranscriptMilestoneSuggestion) => void | Promise<void>;
}

interface NormalizedTopic {
  title: string;
  reason: string;
  focus_skill: string | null;
  suggested_duration_minutes: number;
  agenda: string[];
}

const DEFAULT_AXES: SkillRadarAxis[] = [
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

function normalizeNextTopic(
  raw: SkillBridgeResponse['next_topic'],
  targetRole?: string | null,
): NormalizedTopic | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    return {
      title: raw,
      reason: `Focus session toward ${targetRole || 'your target domain'}.`,
      focus_skill: null,
      suggested_duration_minutes: 45,
      agenda: [
        'Recap milestone progress and unblock open questions (10m)',
        `Applied walkthrough tailored to ${raw} (25m)`,
        'Set concrete deliverable for next confirmed sync (10m)',
      ],
    };
  }
  return {
    title: raw.title,
    reason: raw.reason || `Focus session toward ${targetRole || 'your target domain'}.`,
    focus_skill: raw.focus_skill ?? null,
    suggested_duration_minutes: raw.suggested_duration_minutes || 45,
    agenda:
      Array.isArray(raw.agenda) && raw.agenda.length > 0
        ? raw.agenda
        : [
            'Recap milestone progress and unblock open questions (10m)',
            `Deep dive into ${raw.focus_skill || raw.title} (25m)`,
            'Confirm next deliverable and checkpoint (10m)',
          ],
  };
}

interface SpiderRadarChartProps {
  axes: SkillRadarAxis[];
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
  const width = isCompact ? 440 : 540;
  const height = isCompact ? 265 : 420;
  const cx = width / 2;
  const cy = isCompact ? 132 : 204;
  const radius = isCompact ? 74 : 132;
  const labelOffset = isCompact ? 15 : 20;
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
        className={`w-full ${isCompact ? 'max-w-[440px] mx-auto' : ''} h-auto select-none overflow-visible`}
        role="img"
        aria-label="Skill-Bridge two-series spider radar chart"
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="rgba(255, 255, 255, 0.05)"
          stroke="rgba(167, 243, 208, 0.72)"
          strokeWidth={1.3}
        />

        {rings.slice(0, -1).map((level) => (
          <circle
            key={level}
            cx={cx}
            cy={cy}
            r={radius * level}
            fill="none"
            stroke="rgba(167, 243, 208, 0.36)"
            strokeWidth={0.9}
          />
        ))}

        {geometry.map((g) => {
          const isFocused = selectedSkill === g.axis.skill;
          return (
            <line
              key={g.axis.skill}
              x1={cx}
              y1={cy}
              x2={g.outerX}
              y2={g.outerY}
              stroke={isFocused ? '#fde047' : 'rgba(255, 255, 255, 0.34)'}
              strokeWidth={isFocused ? 1.8 : 0.95}
            />
          );
        })}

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
                fontSize={10}
                fontWeight={600}
                fill="rgba(236, 253, 245, 0.85)"
                fontFamily="monospace"
              >
                {val.toFixed(1)}
              </text>
            );
          })}

        <polygon
          points={targetPoints}
          fill="rgba(45, 212, 191, 0.24)"
          stroke="#5eead4"
          strokeWidth={isCompact ? 1.85 : 2.2}
          strokeLinejoin="round"
        />

        <polygon
          points={currentPoints}
          fill="rgba(251, 191, 36, 0.4)"
          stroke="#fcd34d"
          strokeWidth={isCompact ? 1.85 : 2.2}
          strokeLinejoin="round"
        />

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
              <title>{`${g.axis.skill}: Current Skill Set: ${Math.round(
                g.axis.current_score * 100,
              )}% • Desired Skill Set: ${Math.round(g.axis.target_score * 100)}%`}</title>

              <circle
                cx={g.targetX}
                cy={g.targetY}
                r={isCompact ? 3.1 : isFocused ? 4.8 : 3.8}
                fill="#5eead4"
                stroke="#052e1e"
                strokeWidth={1.2}
              />
              <rect
                x={g.currentX - (isCompact ? 2.6 : isFocused ? 4.2 : 3.2)}
                y={g.currentY - (isCompact ? 2.6 : isFocused ? 4.2 : 3.2)}
                width={isCompact ? 5.2 : isFocused ? 8.4 : 6.4}
                height={isCompact ? 5.2 : isFocused ? 8.4 : 6.4}
                rx={1.2}
                fill="#fcd34d"
                stroke="#052e1e"
                strokeWidth={1.2}
              />

              <text
                x={g.lx}
                y={g.ly}
                dy={g.dy}
                textAnchor={g.textAnchor}
                fontSize={isCompact ? 11.5 : 13}
                fontWeight={isFocused ? 700 : 600}
                fill={isFocused ? '#fde047' : '#ffffff'}
                style={{
                  paintOrder: 'stroke',
                  stroke: 'rgba(8, 30, 21, 0.92)',
                  strokeWidth: isCompact ? 3.5 : 4,
                  strokeLinejoin: 'round',
                }}
              >
                {(() => {
                  const label = g.axis.skill;
                  if (isCompact && label.length > 14 && label.includes(' ')) {
                    const words = label.split(/\s+/);
                    const mid = Math.ceil(words.length / 2);
                    const line1 = words.slice(0, mid).join(' ');
                    const line2 = words.slice(mid).join(' ');
                    return (
                      <>
                        <tspan x={g.lx}>{line1}</tspan>
                        <tspan x={g.lx} dy="1.15em">
                          {line2.length > 16 ? `${line2.slice(0, 15)}…` : line2}
                        </tspan>
                      </>
                    );
                  }
                  return isCompact && label.length > 16 ? `${label.slice(0, 15)}…` : label;
                })()}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        className={`inline-flex flex-col gap-1 rounded-lg border border-emerald-400/35 bg-[#061710]/85 backdrop-blur-xs shadow-xs ${
          isCompact
            ? 'px-2.5 py-1.5 text-[11px] mt-1'
            : 'px-3 py-2 text-xs sm:absolute sm:bottom-1 sm:right-2'
        }`}
      >
        <div className="flex items-center gap-2 text-white font-semibold">
          <span className="inline-flex items-center">
            <span className="w-3.5 h-0.5 bg-teal-300 inline-block" />
            <span className="w-2 h-2 rounded-full bg-teal-300 -ml-2" />
          </span>
          <span>{mentorLabel}</span>
        </div>
        <div className="flex items-center gap-2 text-white font-semibold">
          <span className="inline-flex items-center">
            <span className="w-3.5 h-0.5 bg-amber-300 inline-block" />
            <span className="w-2 h-2 bg-amber-300 -ml-2 inline-block rounded-[1px]" />
          </span>
          <span>{studentLabel}</span>
        </div>
      </div>
    </div>
  );
}

export default function SkillBridgeCard({
  perspective,
  relationshipId,
  initialData,
  sessions,
  progressEntries,
  transcript: transcriptProp,
  isNewMentee = false,
  guidanceDomains,
  refreshKey = 0,
  totalSessionsCount,
  completedSessionsCount,
  reportAlreadySent = false,
  onSessionBooked,
  onSendReport,
  onOpenTranscriptModal,
  onTranscriptSaved,
  onAllotMilestone,
}: SkillBridgeCardProps) {
  const [data, setData] = useState<SkillBridgeResponse | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [isExpanded, setIsExpanded] = useState(false);
  const [transcriptModalOpen, setTranscriptModalOpen] = useState(false);
  const [localTranscript, setLocalTranscript] = useState<MenteeTranscriptRecord | null>(null);
  const [allottingMilestone, setAllottingMilestone] = useState<string | null>(null);
  const [allottedMilestones, setAllottedMilestones] = useState<Record<string, boolean>>({});
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [showAgenda, setShowAgenda] = useState(false);

  const [bookingMode, setBookingMode] = useState(false);
  const [bookTopic, setBookTopic] = useState('');
  const [bookDate, setBookDate] = useState(defaultTomorrowLocal);
  const [bookDuration, setBookDuration] = useState('45');
  const [bookNotes, setBookNotes] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [bookedToast, setBookedToast] = useState<string | null>(null);
  const [sharedWithStudent, setSharedWithStudent] = useState(Boolean(initialData?.skill_bridge_shared));
  const [sharing, setSharing] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const topicInputId = useId();
  const dateInputId = useId();
  const durationInputId = useId();
  const notesInputId = useId();

  const closeModal = useCallback(() => {
    setIsExpanded(false);
    setBookingMode(false);
  }, []);

  useDialogModal(dialogRef, isExpanded, closeModal);

  const loadBridge = useCallback(async () => {
    try {
      setLoading(true);
      const validRel =
        relationshipId && relationshipId.includes('-') && relationshipId.length >= 30
          ? relationshipId
          : undefined;
      const res = await mentorshipsApi.getSkillBridge(validRel);
      setData(res);
      setSharedWithStudent(Boolean(res.skill_bridge_shared));
      setSelectedSkill(null);
    } catch {
      // Keep fallback radar geometry or initial data if endpoint is unavailable
    } finally {
      setLoading(false);
    }
  }, [relationshipId]);

  // Sync initial data if provided, then refresh from backend on mount / relationship switch
  useEffect(() => {
    if (initialData !== undefined) {
      setData(initialData);
    }
  }, [initialData]);

  useEffect(() => {
    loadBridge();
  }, [loadBridge, refreshKey]);

  const effectiveRelId = data?.relationship_id || relationshipId;

  useEffect(() => {
    setLocalTranscript(
      transcriptProp ?? extractLatestTranscript(progressEntries || [], effectiveRelId),
    );
  }, [transcriptProp, progressEntries, effectiveRelId]);

  useEffect(() => {
    let active = true;
    setAllottedMilestones({});
    const internal = new Set([
      'MENTEE_TRANSCRIPT_V1',
      'MENTORSHIP_FINAL_REPORT',
      'MENTORLINK_PRE_CALL_PULSE',
      'MENTORLINK_ARTIFACT_PIN',
    ]);
    const remember = (entries: ProgressEntry[]) => {
      if (!active) return;
      const found: Record<string, boolean> = {};
      for (const entry of entries) {
        if (internal.has(entry.milestone || '')) continue;
        const title = (entry.goal_title || '').trim();
        if (!title) continue;
        found[title] = true;
      }
      setAllottedMilestones((prev) => ({ ...found, ...prev }));
    };
    if (progressEntries) remember(progressEntries);
    if (effectiveRelId && effectiveRelId.includes('-') && effectiveRelId.length >= 30) {
      mentorshipsApi
        .getProgress(effectiveRelId)
        .then(remember)
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [progressEntries, effectiveRelId, refreshKey]);

  function isMilestoneAllotted(title: string) {
    const wanted = title.trim().slice(0, 255).toLowerCase();
    return Object.keys(allottedMilestones).some(
      (item) => allottedMilestones[item] && item.trim().toLowerCase() === wanted,
    );
  }

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{
        relationshipId?: string;
        record?: MenteeTranscriptRecord;
      }>;
      if (custom.detail?.relationshipId === effectiveRelId && custom.detail?.record) {
        setLocalTranscript(custom.detail.record);
      }
    };
    window.addEventListener(TRANSCRIPT_EVENT, handler);
    return () => window.removeEventListener(TRANSCRIPT_EVENT, handler);
  }, [effectiveRelId]);

  const activeTranscript = transcriptProp ?? localTranscript;

  const effectiveData = useMemo(() => {
    if (!data) return null;
    if (!sessions && !progressEntries && !activeTranscript) return data;
    return computeDynamicSkillBridge(
      data,
      sessions || [],
      progressEntries || [],
      activeTranscript,
    );
  }, [data, sessions, progressEntries, activeTranscript]);

  const axes = useMemo<SkillEvolutionAxis[]>(() => {
    const raw = effectiveData?.axes;
    const base = raw && raw.length >= 3 ? raw : DEFAULT_AXES;
    return base.map((a) => ({
      ...a,
      initial_score:
        typeof (a as SkillEvolutionAxis).initial_score === 'number'
          ? (a as SkillEvolutionAxis).initial_score
          : a.tier === 'shared_core'
            ? Math.min(0.7, a.current_score)
            : 0.1,
    }));
  }, [effectiveData?.axes]);

  const counts = useMemo(() => {
    if (effectiveData?.counts) return effectiveData.counts;
    const rings = effectiveData?.rings;
    return {
      shared_core: rings?.shared_core?.length ?? axes.filter((a) => a.tier === 'shared_core').length,
      bridged: rings?.bridged?.length ?? axes.filter((a) => a.tier === 'bridged').length,
      in_progress: rings?.in_progress?.length ?? axes.filter((a) => a.tier === 'in_progress').length,
      target_gaps: rings?.target_gaps?.length ?? axes.filter((a) => a.tier === 'target_gaps').length,
      mentor_stack_total: axes.length,
    };
  }, [effectiveData?.counts, effectiveData?.rings, axes]);

  const selectedAxis = useMemo(
    () => (selectedSkill ? axes.find((a) => a.skill === selectedSkill) || null : null),
    [axes, selectedSkill],
  );

  const targetGapsList = useMemo(
    () => effectiveData?.rings?.target_gaps ?? axes.filter((a) => a.tier === 'target_gaps').map((a) => a.skill),
    [effectiveData?.rings?.target_gaps, axes],
  );

  const activeGapSelection =
    selectedSkill && targetGapsList.includes(selectedSkill) ? selectedSkill : null;

  const normalizedBaseTopic = useMemo(
    () => normalizeNextTopic(effectiveData?.next_topic, effectiveData?.target_role),
    [effectiveData?.next_topic, effectiveData?.target_role],
  );

  const displayTopic = useMemo(() => {
    if (activeGapSelection) {
      const targetRole = data?.target_role || 'Target Role';
      return {
        title: `Bridge Skill Gap: ${activeGapSelection}`,
        focus_skill: activeGapSelection,
        suggested_duration_minutes: normalizedBaseTopic?.suggested_duration_minutes || 45,
        reason: data?.paired
          ? `Focused ${targetRole} deep-dive on ${activeGapSelection} with ${
              perspective === 'mentor' ? data.student_name || 'your mentee' : data.mentor_name || 'your mentor'
            }.`
          : `Prioritizes missing ${targetRole} competency (${activeGapSelection}).`,
        agenda: [
          `Clarify current foundations and blockers in ${activeGapSelection} (10m)`,
          `Applied walkthrough of ${activeGapSelection} for ${targetRole} (25m)`,
          `Define a concrete ${activeGapSelection} milestone before next sync (10m)`,
        ],
      };
    }
    return normalizedBaseTopic;
  }, [data, activeGapSelection, perspective, normalizedBaseTopic]);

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
    const targetRelId = data?.relationship_id || relationshipId;
    if (!targetRelId || !bookTopic.trim() || !bookDate) return;
    setBooking(true);
    setBookError(null);
    try {
      await mentorshipsApi.createSession(targetRelId, {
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
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setBookError(
        eObj?.response?.data?.message || eObj?.message || 'Could not schedule session.',
      );
    } finally {
      setBooking(false);
    }
  }

  const alignPct = effectiveData?.alignment_percent ?? 0;
  const isPaired = Boolean((effectiveData?.paired ?? data?.paired) && effectiveRelId);

  async function toggleStudentVisibility(event: MouseEvent) {
    event.stopPropagation();
    if (!effectiveRelId || sharing) return;
    const next = !sharedWithStudent;
    setSharing(true);
    try {
      await mentorshipsApi.setSkillBridgeShared(effectiveRelId, next);
      setSharedWithStudent(next);
      setData((prev) => (prev ? { ...prev, skill_bridge_shared: next } : prev));
    } catch {
      // Keep the previous visibility if the save fails.
    } finally {
      setSharing(false);
    }
  }

  function triggerTranscriptModal() {
    if (onOpenTranscriptModal) {
      onOpenTranscriptModal();
    } else {
      setIsExpanded(false);
      setTranscriptModalOpen(true);
    }
  }

  async function handleQuickAllotMilestone(milestone: MenteeTranscriptMilestoneSuggestion) {
    if (!effectiveRelId || allottingMilestone || isMilestoneAllotted(milestone.title)) return;
    setAllottingMilestone(milestone.title);
    try {
      if (onAllotMilestone) {
        await onAllotMilestone(milestone);
      } else {
        await mentorshipsApi.submitProgressUpdate(effectiveRelId, {
          goal_title: milestone.title.slice(0, 255),
          milestone: milestone.domain.slice(0, 255),
          notes: `${milestone.timeframe} · ${milestone.rationale}`.slice(0, 500),
          progress_percent: 0,
          task_completed: false,
        });
      }
      setAllottedMilestones((prev) => ({ ...prev, [milestone.title]: true }));
      await loadBridge();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '';
      if (message.includes('already been allotted')) {
        setAllottedMilestones((prev) => ({ ...prev, [milestone.title.slice(0, 255)]: true }));
      }
    } finally {
      setAllottingMilestone(null);
    }
  }
  const reportSessionStatus = useMemo(
    () =>
      getSessionCompletionSummary(
        sessions || [],
        totalSessionsCount !== undefined
          ? { total: totalSessionsCount, completed: completedSessionsCount ?? 0 }
          : undefined,
      ),
    [sessions, totalSessionsCount, completedSessionsCount],
  );

  return (
    <>
      <div
        onClick={() => openPopOut()}
        className="tracker-card rounded-2xl p-5 text-white flex flex-col justify-between relative overflow-hidden hover-lift cursor-pointer group h-full"
      >
        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white block truncate">
              {perspective === 'mentor' ? 'Mentee Skill Radar' : 'Skill Radar'}
            </span>
            <p className="text-xs font-medium text-emerald-200 truncate mt-0.5">
              {data?.paired
                ? perspective === 'mentor'
                  ? `${data.student_name || 'Mentee'} • Current vs. Desired Skill Set`
                  : `${data.target_role || 'Skill Plan'} • ${data.mentor_name || 'Mentor'}`
                : 'Current vs. Desired Skill Set'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {perspective === 'mentor' && isPaired ? (
              <button
                type="button"
                aria-pressed={sharedWithStudent}
                disabled={sharing}
                onClick={toggleStudentVisibility}
                title={
                  sharedWithStudent
                    ? 'This student can see the skill bridge on their dashboard'
                    : 'Let this student see the skill bridge on their dashboard'
                }
                className={`tracker-ghost-btn px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors border ${
                  sharedWithStudent
                    ? 'bg-emerald-400 text-emerald-950 border-emerald-200'
                    : 'bg-white/15 text-white border-emerald-300/40 hover:bg-white/25'
                }`}
              >
                <Eye size={12} />
                <span>{sharedWithStudent ? 'Visible to student' : 'Show on dashboard'}</span>
              </button>
            ) : (
              <>
                <span className="badge-emerald text-[11px] font-bold py-0.5 px-2.5 font-mono whitespace-nowrap">
                  {loading && !data ? '…' : `${alignPct}% Aligned`}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openPopOut();
                  }}
                  className="tracker-ghost-btn p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                  aria-label="Open interactive Skill-Bridge Radar"
                >
                  <Maximize2
                    size={14}
                    className="text-white group-hover:text-emerald-300 transition-colors"
                  />
                </button>
              </>
            )}
          </div>
        </div>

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
              mentorLabel="Desired Skill Set"
              studentLabel="Current Skill Set"
            />
          )}
        </div>

        <div className="relative z-10 pt-2.5 border-t border-white/20 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-white font-medium truncate flex items-center gap-1.5 min-w-0">
              <Sparkles size={13} className="text-emerald-300 shrink-0" />
              <span className="truncate">
                {displayTopic ? displayTopic.title : 'Click to inspect skill gaps'}
              </span>
              {displayTopic && (
                <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-400/15 text-emerald-200 font-mono text-[10px] font-semibold">
                  <Clock size={10} className="text-emerald-300" />
                  {formatSuggestedDuration(displayTopic.suggested_duration_minutes)}
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {perspective === 'mentor' && isPaired && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerTranscriptModal();
                  }}
                  title={
                    activeTranscript
                      ? 'Update transcript to refresh skill radar and milestone suggestions'
                      : 'Add transcript to build skill radar and suggest upcoming milestones'
                  }
                  className="tracker-ghost-btn px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 border border-emerald-300/40 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <FileText size={11} className="text-emerald-300" />
                  <span>{activeTranscript ? 'Update Transcript' : 'Add Transcript'}</span>
                </button>
              )}
              {perspective === 'mentor' && (
                <span className="badge-emerald text-[11px] font-bold py-0.5 px-2.5 font-mono whitespace-nowrap shrink-0">
                  {loading && !data ? '…' : `${alignPct}% Aligned`}
                </span>
              )}
            </div>
          </div>

          {perspective === 'mentor' &&
            isPaired &&
            activeTranscript &&
            activeTranscript.suggestedMilestones.length > 0 && (
              <div className="p-2.5 rounded-xl bg-white/10 border border-emerald-300/25 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <span className="font-bold text-emerald-200 block truncate">
                    Next Milestone Idea: {activeTranscript.suggestedMilestones[0].title}
                  </span>
                  <span className="text-[10px] text-white/75 block truncate">
                    From transcript ({activeTranscript.suggestedMilestones.length} suggestions ·{' '}
                    {activeTranscript.suggestedMilestones[0].timeframe})
                  </span>
                </div>
                {!isMilestoneAllotted(activeTranscript.suggestedMilestones[0].title) && (
                <button
                  type="button"
                  disabled={allottingMilestone === activeTranscript.suggestedMilestones[0].title}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleQuickAllotMilestone(activeTranscript.suggestedMilestones[0]);
                  }}
                  className="tracker-ghost-btn shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/80 hover:bg-emerald-500 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-70"
                >
                  {allottingMilestone === activeTranscript.suggestedMilestones[0].title ? (
                    <Loader2 size={10} className="animate-spin" />
                  ) : (
                    <>
                      <Plus size={10} /> Allot
                    </>
                  )}
                </button>
                )}
                {isMilestoneAllotted(activeTranscript.suggestedMilestones[0].title) && (
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-100 text-[10px] font-bold inline-flex items-center gap-1">
                    <CheckCircle2 size={10} /> Allotted
                  </span>
                )}
              </div>
            )}

          {perspective === 'mentor' && isPaired && onSendReport && (
            <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-emerald-100/90 whitespace-nowrap">
                Sessions: {reportSessionStatus.concludedCount}/{reportSessionStatus.totalCount}
              </span>
              <button
                type="button"
                disabled={!reportSessionStatus.isComplete}
                onClick={(e) => {
                  e.stopPropagation();
                  onSendReport();
                }}
                title={
                  reportSessionStatus.isComplete
                    ? 'Review and send the detailed outcome report to the student dashboard'
                    : `Complete all scheduled sessions (${reportSessionStatus.concludedCount}/${reportSessionStatus.totalCount}) to unlock the final report`
                }
                className={`tracker-ghost-btn px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  reportSessionStatus.isComplete
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-white cursor-pointer shadow-xs'
                    : 'bg-white/15 text-white/75 border border-white/25 cursor-not-allowed'
                }`}
              >
                <Send size={11} />
                <span>{reportAlreadySent ? 'Resend Detailed Report' : 'Send Detailed Report'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={titleId}
        className="m-auto w-[min(100vw-2rem,56rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
      >
        {isExpanded && (
          <div className="card w-full p-6 relative shadow-2xl text-black dark:text-white space-y-5">
            <div className="flex items-start justify-between gap-4 pr-8 pb-4 border-b border-black/10 dark:border-white/10">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 id={titleId} className="text-lg font-bold tracking-tight text-black dark:text-white">
                    Current Skill Set vs. Desired Skill Set
                  </h1>
                  <span className="badge-emerald text-xs font-mono">
                    {alignPct}% Match
                  </span>
                </div>
                <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                  {isPaired
                    ? `Comparing ${data?.student_name || 'mentee'}'s current skill set against the desired skill set for ${
                        data?.target_role || 'Target Role'
                      }. Click any skill spoke to inspect.`
                    : `Comparing current skill set against the desired ${data?.target_role || 'Target'} skill set.`}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="absolute right-5 top-5 w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer"
                aria-label="Close expanded radar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="tracker-card lg:col-span-7 rounded-2xl p-5 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <SpiderRadarChart
                    axes={axes}
                    variant="expanded"
                    selectedSkill={selectedSkill}
                    onSelectSkill={(skill) => {
                      setSelectedSkill((prev) => (prev === skill ? null : skill));
                      setBookingMode(false);
                    }}
                    mentorLabel="Desired Skill Set"
                    studentLabel="Current Skill Set"
                  />
                  <p className="text-xs text-emerald-100/90 mt-3 leading-relaxed">
                    Teal marks the desired skill set across {axes.length} skills; gold marks the mentee&apos;s current skill set built from existing skills and completed sessions.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {bookingMode && effectiveRelId ? (
                  <form
                    onSubmit={handleConfirmBook}
                    className="space-y-3 text-xs p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  >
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
                      <label htmlFor={topicInputId} className="label">
                        Session Topic *
                      </label>
                      <input
                        id={topicInputId}
                        type="text"
                        required
                        autoFocus
                        value={bookTopic}
                        onChange={(e) => setBookTopic(e.target.value)}
                        className="input"
                      />
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor={dateInputId} className="label">
                          Date &amp; Time *
                        </label>
                        <input
                          id={dateInputId}
                          type="datetime-local"
                          required
                          value={bookDate}
                          onChange={(e) => setBookDate(e.target.value)}
                          className="input font-mono w-full"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor={durationInputId} className="label">
                            Duration (mins)
                          </label>
                          {displayTopic && (
                            <button
                              type="button"
                              onClick={() => setBookDuration(String(displayTopic.suggested_duration_minutes))}
                              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                            >
                              AI Suggested: {displayTopic.suggested_duration_minutes}m
                            </button>
                          )}
                        </div>
                        <input
                          id={durationInputId}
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
                      <label htmlFor={notesInputId} className="label">
                        Synthesized Agenda Notes
                      </label>
                      <textarea
                        id={notesInputId}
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
                        <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                          <div className="p-2 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-black/75 dark:text-white/80">
                            Initial: <strong>{Math.round(selectedAxis.initial_score * 100)}%</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300">
                            Current: <strong>{Math.round(selectedAxis.current_score * 100)}%</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-700 dark:text-teal-300">
                            Desired: <strong>{Math.round(selectedAxis.target_score * 100)}%</strong>
                          </div>
                        </div>
                        {selectedAxis.evidence && (
                          <p className="text-[11px] text-black/60 dark:text-white/60">
                            Evidence: {selectedAxis.evidence.tasks_completed ?? 0} task(s) done ·{' '}
                            {selectedAxis.evidence.tasks_allotted ?? 0} task(s) allotted ·{' '}
                            {selectedAxis.evidence.sessions_completed ?? 0} session/feedback match(es)
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                        Skills Breakdown ({counts.target_gaps} Missing · {counts.in_progress} Learning ·{' '}
                        {counts.shared_core + counts.bridged} Covered)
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
                              aria-pressed={isSelected}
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

                    {perspective === 'mentor' && isPaired && (
                      <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-black dark:text-white flex items-center gap-1.5">
                            <FileText size={13} className="text-emerald-600 dark:text-emerald-400" />
                            <span>
                              {activeTranscript
                                ? 'Upcoming Milestones from Transcript'
                                : 'Calibrate with Mentee Transcript'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={triggerTranscriptModal}
                            className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            {activeTranscript ? 'Update Transcript' : '+ Add Transcript'}
                          </button>
                        </div>

                        {activeTranscript ? (
                          <div className="space-y-2">
                            <p className="text-[11px] text-black/65 dark:text-white/65 leading-relaxed">
                              {activeTranscript.summary}
                            </p>
                            {activeTranscript.suggestedMilestones.map((ms) => {
                              const isAllotted = isMilestoneAllotted(ms.title);
                              const isBusy = allottingMilestone === ms.title;
                              return (
                                <div
                                  key={ms.title}
                                  className="p-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-black dark:text-white truncate text-[11px]">
                                      {ms.title}
                                    </p>
                                    <p className="text-[10px] text-black/55 dark:text-white/55">
                                      {ms.domain} · {ms.timeframe}
                                    </p>
                                  </div>
                                  {isAllotted ? (
                                    <span className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                      <CheckCircle2 size={10} /> Allotted
                                    </span>
                                  ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(allottingMilestone)}
                                    onClick={() => handleQuickAllotMilestone(ms)}
                                    className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer btn-primary"
                                  >
                                    {isBusy ? (
                                      <Loader2 size={10} className="animate-spin" />
                                    ) : (
                                      <>
                                        <Plus size={10} /> Allot
                                      </>
                                    )}
                                  </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                            Add an academic or meeting transcript to refine this Skill Spider Chart and suggest new upcoming milestones.
                          </p>
                        )}
                      </div>
                    )}

                    {displayTopic && (
                      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                              <Sparkles size={12} /> Next Recommended Topic
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[10px] font-mono font-semibold">
                              <Clock size={10} /> Suggested: {displayTopic.suggested_duration_minutes}m
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-expanded={showAgenda}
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
                        ) : isPaired ? (
                          <button
                            type="button"
                            onClick={startBookingFlow}
                            className="btn-primary w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CalendarPlus size={14} />
                            <span>
                              {activeGapSelection
                                ? `Book Sync: ${activeGapSelection} (~${displayTopic.suggested_duration_minutes}m)`
                                : `Schedule Recommended Topic (~${displayTopic.suggested_duration_minutes}m)`}
                            </span>
                          </button>
                        ) : perspective === 'student' ? (
                          <Link
                            to={
                              displayTopic.focus_skill
                                ? `/dashboard/student/discover?skill=${encodeURIComponent(
                                    displayTopic.focus_skill,
                                  )}`
                                : '/dashboard/student/discover'
                            }
                            onClick={closeModal}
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
                            onClick={closeModal}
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
        )}
      </dialog>

      {perspective === 'mentor' && isPaired && effectiveRelId && !onOpenTranscriptModal && (
        <MenteeTranscriptModal
          open={transcriptModalOpen}
          relationshipId={effectiveRelId}
          studentName={data?.student_name || 'Mentee'}
          targetRole={data?.target_role || undefined}
          guidanceDomains={guidanceDomains}
          existingAxes={axes}
          existingTranscript={activeTranscript}
          isNewMentee={isNewMentee}
          onClose={() => setTranscriptModalOpen(false)}
          onSaved={async (rec) => {
            setLocalTranscript(rec);
            await loadBridge();
            await onTranscriptSaved?.(rec);
          }}
          onAllotMilestone={handleQuickAllotMilestone}
        />
      )}
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Check,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  Github,
  Linkedin,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
  UserRound,
  Video,
  XCircle,
} from 'lucide-react';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SkillBridgeResponse,
  type SuggestedSlot,
} from '@/api/mentorships';
import type { StudentDetails } from '@/api/students';
import MentorAssistant from '@/components/ai/MentorAssistant';
import MentorshipReportModal from '@/components/common/MentorshipReportModal';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import MentorshipCalendarCard, {
  type CalendarMeetingItem,
} from '@/components/dashboard/MentorshipCalendarCard';
import SkillBridgeCard from '@/components/dashboard/SkillBridgeCard';
import SyncWorkspaceCard from '@/components/dashboard/SyncWorkspaceCard';
import AllotmentInbox from '@/components/mentor/AllotmentInbox';
import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';
import {
  MentorCancelSessionModal,
  MentorPostSessionModal,
  MentorRescheduleModal,
} from '@/components/mentor/MentorSessionModals';
import MenteeTranscriptModal from '@/components/mentor/MenteeTranscriptModal';
import { formatDateTime } from '@/utils/format';
import { MAX_MENTOR_CAPACITY, parseMentorAvailability } from '@/utils/mentorAvailability';
import {
  applyTranscriptToSessionPlan,
  extractLatestTranscript,
  isNewlyAllottedMentee,
} from '@/utils/menteeTranscript';
import {
  getSessionCompletionSummary,
  isFinalMentorshipReportEntry,
} from '@/utils/mentorshipReport';
import { mergeProgressTasks, type DashboardTaskItem } from '@/utils/progressTasks';
import {
  computeMenteeAttentionStatus,
  parseSyncWorkspaceEntries,
} from '@/utils/syncBriefArtifacts';
import { toSafeExternalUrl } from '@/utils/url';
import {
  getConcludedTiming,
  getSessionDisplayStatus,
  getSessionEffectiveDateIso,
  isConcludedSession,
  isConfirmedScheduledSession,
  isUpcomingPlannedSession,
  needsMentorPostSessionFeedback,
} from '@/utils/sessionStatus';

interface MenteeWorkspaceState {
  id: string;
  studentName: string;
  subtitle: string;
  degree: string;
  studentProgram?: string | null;
  studentProfile: StudentDetails | null;
  term: string;
  initial: string;
  avatarColor: string;
  goal: string;
  meetingCount: number;
  totalSessions: number;
  nextSession: MentorshipSessionItem | null;
  lastSession: MentorshipSessionItem | null;
  sessions: MentorshipSessionItem[];
  suggestedSlots: SuggestedSlot[];
  nextSuggestedTopic?: { title: string; duration: number } | null;
  guidanceDomains: string[];
  tasks: DashboardTaskItem[];
  rawProgress: ProgressEntry[];
}

function extractMenteeGuidanceDomains(student: MentorMenteeItem['student']): string[] {
  if (!student) return ['General Guidance'];
  const raw = [
    ...(student.preferred_domains || []),
    ...(student.career_interests || []),
    ...(student.target_roles || []),
    ...(student.target_industries || []),
  ]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);
  const seen = new Set<string>();
  const domains: string[] = [];
  for (const item of raw) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      domains.push(item);
    }
  }
  return domains.length > 0 ? domains : ['General Guidance'];
}

export default function MentorDashboard() {
  const [mentees, setMentees] = useState<MenteeWorkspaceState[]>([]);
  const [selectedMenteeId, setSelectedMenteeId] = useState<string>('');
  const [conductedTotal, setConductedTotal] = useState(0);
  const [mentorWeeklySlots, setMentorWeeklySlots] = useState<string[]>([]);
  const [mentorMaxMentees, setMentorMaxMentees] = useState(MAX_MENTOR_CAPACITY);
  const [hasMentorProfile, setHasMentorProfile] = useState(true);
  const [mentorIsAvailable, setMentorIsAvailable] = useState(true);
  const [hasPendingRequests, setHasPendingRequests] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState<MentorshipSessionItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MentorshipSessionItem | null>(null);
  const [postSessionTarget, setPostSessionTarget] = useState<{
    session: MentorshipSessionItem;
    studentName?: string;
  } | null>(null);

  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('General Guidance');
  const [customDomainsByRel, setCustomDomainsByRel] = useState<Record<string, string[]>>({});
  const [addingCustomDomain, setAddingCustomDomain] = useState(false);
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [radarRefreshKey, setRadarRefreshKey] = useState(0);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportBridge, setReportBridge] = useState<SkillBridgeResponse | null>(null);
  const [reportToast, setReportToast] = useState<string | null>(null);
  const [transcriptModalOpen, setTranscriptModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    try {
      const [apiMentees, sessionMetrics, mentorProfile, incomingRequests] = await Promise.all([
        mentorsApi.getMeMentees().catch(() => [] as MentorMenteeItem[]),
        mentorshipsApi.getSessionMetrics().catch(() => null),
        mentorsApi.getMeProfile().catch(() => null),
        mentorsApi.getMeRequests().catch(() => []),
      ]);

      setHasPendingRequests(
        Array.isArray(incomingRequests) &&
          incomingRequests.some((r) => r.status === 'submitted'),
      );

      setHasMentorProfile(Boolean(mentorProfile));
      if (mentorProfile) {
        const parsed = parseMentorAvailability(
          mentorProfile.availability,
          mentorProfile.available_slots,
        );
        setMentorWeeklySlots(parsed.slots);
        setMentorMaxMentees(
          Math.min(
            MAX_MENTOR_CAPACITY,
            Math.max(1, mentorProfile.max_mentees || MAX_MENTOR_CAPACITY),
          ),
        );
        setMentorIsAvailable(mentorProfile.is_available !== false);
      } else {
        setMentorWeeklySlots([]);
        setMentorMaxMentees(MAX_MENTOR_CAPACITY);
        setMentorIsAvailable(true);
      }

      if (sessionMetrics?.metrics) {
        setConductedTotal(sessionMetrics.metrics.conducted_sessions ?? 0);
      }

      const cappedApiMentees = Array.isArray(apiMentees)
        ? apiMentees.slice(0, MAX_MENTOR_CAPACITY)
        : [];

      if (cappedApiMentees.length === 0) {
        setMentees([]);
        setSelectedMenteeId('');
        return;
      }

      const mapped = await Promise.all(
        cappedApiMentees.map(async (m, idx): Promise<MenteeWorkspaceState> => {
          const st = m.student;
          const rel = m.relationship;
          const name = st?.display_name || 'Student Mentee';
          const initials = name
            .split(' ')
            .filter(Boolean)
            .map((p) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);

          const [progressList, sessionsList, planData] = await Promise.all([
            mentorshipsApi.getProgress(rel.id).catch(() => []),
            mentorshipsApi.getSessions(rel.id).catch(() => []),
            mentorshipsApi.getSessionPlan(rel.id).catch(() => null),
          ]);

          const now = Date.now();
          const upcoming =
            sessionsList
              .filter(
                (s) =>
                  s.status === 'scheduled' &&
                  s.scheduled_at &&
                  new Date(s.scheduled_at).getTime() >= now - 15 * 60 * 1000,
              )
              .sort(
                (a, b) =>
                  new Date(a.scheduled_at || 0).getTime() -
                  new Date(b.scheduled_at || 0).getTime(),
              )[0] || null;
          const pastOrDone =
            sessionsList
              .filter(
                (s) =>
                  s.status !== 'cancelled' &&
                  (s.status === 'completed' ||
                    (s.scheduled_at && new Date(s.scheduled_at).getTime() <= now)),
              )
              .sort(
                (a, b) =>
                  new Date(b.scheduled_at || 0).getTime() -
                  new Date(a.scheduled_at || 0).getTime(),
              )[0] || null;

          const transcript = extractLatestTranscript(progressList, rel.id);
          const effectivePlan = planData
            ? applyTranscriptToSessionPlan(planData, transcript)
            : null;
          const fallbackLesson = transcript?.customLessons?.[0];

          return {
            id: rel.id,
            studentName: name,
            subtitle: st?.email || 'IITM BS',
            degree: st?.program
              ? `${st.program}${st.academic_level ? ` (${st.academic_level})` : ''}`
              : 'BS Program',
            studentProgram: st?.program ?? null,
            studentProfile: st ? (st as StudentDetails) : null,
            term: st?.academic_level || 'Degree Level',
            initial: initials || 'SM',
            avatarColor: idx % 2 === 0 ? 'bg-emerald-600' : 'bg-yellow-500',
            goal:
              st?.mentoring_needs ||
              st?.career_interests?.join(', ') ||
              st?.target_roles?.join(', ') ||
              'Skill growth & career transition',
            meetingCount:
              m.session_summary?.completed ??
              sessionsList.filter((s) => s.status === 'completed').length,
            totalSessions:
              m.session_summary?.total ??
              sessionsList.filter((s) => s.status !== 'cancelled' && s.status !== 'no_show').length,
            nextSession: upcoming,
            lastSession: pastOrDone,
            sessions: sessionsList,
            suggestedSlots: effectivePlan?.suggested_slots || [],
            nextSuggestedTopic: effectivePlan?.next_suggested
              ? {
                  title: effectivePlan.next_suggested.title,
                  duration: effectivePlan.next_suggested.suggested_duration_minutes || 45,
                }
              : fallbackLesson
                ? {
                    title: fallbackLesson.title,
                    duration: fallbackLesson.suggestedDurationMinutes || 45,
                  }
                : null,
            guidanceDomains: extractMenteeGuidanceDomains(st),
            tasks: mergeProgressTasks(progressList, 'Ongoing'),
            rawProgress: progressList,
          };
        }),
      );

      setMentees(mapped);
      setRadarRefreshKey((k) => k + 1);
      setSelectedMenteeId((prev) =>
        prev && mapped.some((item) => item.id === prev) ? prev : mapped[0].id,
      );
    } catch {
      setMentees([]);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const activeMentee =
    mentees.find((m) => m.id === selectedMenteeId) || mentees[0] || null;

  const refreshActiveMenteeDetails = useCallback(async (relId: string) => {
    try {
      const [progressList, sessionsList, planData] = await Promise.all([
        mentorshipsApi.getProgress(relId).catch(() => []),
        mentorshipsApi.getSessions(relId).catch(() => []),
        mentorshipsApi.getSessionPlan(relId).catch(() => null),
      ]);
      const now = Date.now();
      const upcoming =
        sessionsList
          .filter(
            (s) =>
              s.status === 'scheduled' &&
              s.scheduled_at &&
              new Date(s.scheduled_at).getTime() >= now - 15 * 60 * 1000,
          )
          .sort(
            (a, b) =>
              new Date(a.scheduled_at || 0).getTime() -
              new Date(b.scheduled_at || 0).getTime(),
          )[0] || null;
      const pastOrDone =
        sessionsList
          .filter(
            (s) =>
              s.status !== 'cancelled' &&
              (s.status === 'completed' ||
                (s.scheduled_at && new Date(s.scheduled_at).getTime() <= now)),
          )
          .sort(
            (a, b) =>
              new Date(b.scheduled_at || 0).getTime() -
              new Date(a.scheduled_at || 0).getTime(),
          )[0] || null;

      const transcript = extractLatestTranscript(progressList, relId);
      const effectivePlan = planData
        ? applyTranscriptToSessionPlan(planData, transcript)
        : null;
      const fallbackLesson = transcript?.customLessons?.[0];

      setMentees((prev) =>
        prev.map((m) =>
          m.id === relId
            ? {
                ...m,
                meetingCount: sessionsList.filter((s) => isConcludedSession(s)).length,
                totalSessions: sessionsList.filter(
                  (s) => s.status !== 'cancelled' && s.status !== 'no_show',
                ).length,
                nextSession: upcoming,
                lastSession: pastOrDone,
                sessions: sessionsList,
                suggestedSlots: effectivePlan?.suggested_slots || m.suggestedSlots,
                nextSuggestedTopic: effectivePlan?.next_suggested
                  ? {
                      title: effectivePlan.next_suggested.title,
                      duration: effectivePlan.next_suggested.suggested_duration_minutes || 45,
                    }
                  : fallbackLesson
                    ? {
                        title: fallbackLesson.title,
                        duration: fallbackLesson.suggestedDurationMinutes || 45,
                      }
                    : m.nextSuggestedTopic,
                tasks: mergeProgressTasks(progressList, 'Ongoing'),
                rawProgress: progressList,
              }
            : m,
        ),
      );
      setRadarRefreshKey((k) => k + 1);
    } catch {
      // ignore transient error
    }
  }, []);

  const availableTaskDomains = (() => {
    if (!activeMentee) return ['General Guidance'];
    const custom = customDomainsByRel[activeMentee.id] || [];
    const seen = new Set<string>();
    const combined: string[] = [];
    for (const dom of [...activeMentee.guidanceDomains, ...custom]) {
      const clean = dom.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        combined.push(clean);
      }
    }
    return combined.length > 0 ? combined : ['General Guidance'];
  })();

  const selectedTaskDomain = availableTaskDomains.includes(newTaskCategory)
    ? newTaskCategory
    : availableTaskDomains[0];

  function handleAddCustomDomain() {
    if (!activeMentee) return;
    const clean = customDomainInput.trim();
    if (!clean) return;
    setCustomDomainsByRel((prev) => {
      const existing = prev[activeMentee.id] || [];
      if (existing.some((d) => d.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, [activeMentee.id]: [...existing, clean] };
    });
    setNewTaskCategory(clean);
    setCustomDomainInput('');
    setAddingCustomDomain(false);
  }

  async function handleAllotTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !activeMentee) return;
    setSavingTask(true);
    setTaskError(null);
    try {
      await mentorshipsApi.submitProgressUpdate(activeMentee.id, {
        goal_title: newTaskTitle.trim().slice(0, 255),
        milestone: selectedTaskDomain.slice(0, 255),
        task_completed: false,
        progress_percent: 0,
      });
      await refreshActiveMenteeDetails(activeMentee.id);
      setNewTaskTitle('');
      setAddingCustomDomain(false);
      setCustomDomainInput('');
      setIsAddingTask(false);
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setTaskError(eObj?.response?.data?.message || eObj?.message || 'Unable to allot task.');
    } finally {
      setSavingTask(false);
    }
  }

  async function handleMarkTaskDone(task: DashboardTaskItem) {
    if (!activeMentee || task.done) return;
    try {
      await mentorshipsApi.submitProgressUpdate(activeMentee.id, {
        goal_title: task.title.slice(0, 255),
        milestone: task.category,
        notes: task.due,
        task_completed: true,
        progress_percent: 100,
      });
      await refreshActiveMenteeDetails(activeMentee.id);
    } catch {
      // keep state accurate if backend rejects
    }
  }

  const totalTasks = activeMentee?.tasks.length || 0;
  const completedTasks = activeMentee?.tasks.filter((t) => t.done).length || 0;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const totalPlannedAggregate = mentees.reduce((acc, m) => acc + m.totalSessions, 0);
  const completedAggregate = Math.max(
    conductedTotal,
    mentees.reduce((acc, m) => acc + m.meetingCount, 0),
  );
  const activeSummary = activeMentee
    ? getSessionCompletionSummary(activeMentee.sessions, {
        total: activeMentee.totalSessions,
        completed: activeMentee.meetingCount,
      })
    : {
        concludedCount: completedAggregate,
        totalCount: totalPlannedAggregate,
        isComplete: false,
      };
  const nextSyncLabel = activeMentee?.nextSession?.scheduled_at
    ? formatDateTime(activeMentee.nextSession.scheduled_at)
    : 'To be scheduled';

  const allCalendarSessions: CalendarMeetingItem[] = mentees.flatMap((m) =>
    m.sessions.map((s) => ({
      ...s,
      participantName: m.studentName,
    })),
  );
  const effectiveMaxMentees = Math.min(MAX_MENTOR_CAPACITY, mentorMaxMentees);
  const hasFreeSchedule =
    mentorIsAvailable &&
    mentorWeeklySlots.length > 0 &&
    mentees.length < effectiveMaxMentees;
  const showIncomingRequests = hasFreeSchedule && hasPendingRequests;
  const activeDegreeShort = activeMentee
    ? activeMentee.degree.replace(/\s*\([^)]*\)$/, '').trim()
    : '';
  const isNewMentee = activeMentee
    ? isNewlyAllottedMentee(activeMentee.sessions, {
        total: activeMentee.totalSessions,
        completed: activeMentee.meetingCount,
      })
    : false;
  const activeTranscript = activeMentee
    ? extractLatestTranscript(activeMentee.rawProgress, activeMentee.id)
    : null;
  const activeFirstName = activeMentee?.studentName.split(' ')[0] || 'Mentee';
  const scheduleChatHref = activeMentee
    ? `/dashboard/mentor/messages?mentee=${activeMentee.id}&draft=${encodeURIComponent(
        `Hi ${activeFirstName}, excited to start our mentorship! ${
          activeTranscript
            ? 'I reviewed your transcript and drafted a custom lesson plan. '
            : ''
        }Let's schedule our first meeting this week. Which of my open slots works best for you?`,
      )}`
    : '/dashboard/mentor/messages';

  return (
    <div className="p-4 sm:p-6 pb-24 max-w-6xl mx-auto space-y-4 sm:space-y-5 text-black dark:text-white">
      {/* ══ Top Hero Row: Header + Top Mentee Selector + 2x2 KPIs (left) & Small Top-Right Calendar ══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 flex flex-col justify-between gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
                Mentor Workspace
              </h1>
              <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
                Track active mentees, assign milestones, and manage mentorship sessions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeMentee && (
                <Link
                  to={`/dashboard/mentor/messages?mentee=${activeMentee.id}`}
                  className="btn-primary py-2 px-3 text-xs font-bold flex items-center gap-1.5 shadow-md"
                >
                  <MessageSquare size={14} />
                  <span>Message {activeMentee.studentName.split(' ')[0]}</span>
                </Link>
              )}
            </div>
          </div>

          {mentees.length > 0 && activeMentee && (
            <div
              role="region"
              aria-label="Select Mentee"
              className="rounded-2xl p-2 bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50 px-2">
                  Select Mentee:
                </span>
                {mentees.map((mentee) => {
                  const isSelected = mentee.id === activeMentee.id;
                  const chipIsNew = isNewlyAllottedMentee(mentee.sessions, {
                    total: mentee.totalSessions,
                    completed: mentee.meetingCount,
                  });
                  const chipFeedbackDueCount = mentee.sessions.filter((s) =>
                    needsMentorPostSessionFeedback(s),
                  ).length;
                  return (
                    <button
                      key={mentee.id}
                      type="button"
                      onClick={() => setSelectedMenteeId(mentee.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/50'
                          : 'bg-black/5 dark:bg-white/5 text-black/75 dark:text-white/75 hover:bg-black/10 dark:hover:bg-white/10'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-black/10 dark:bg-white/10 text-black dark:text-white'
                        }`}
                      >
                        {mentee.initial}
                      </span>
                      <span>{mentee.studentName}</span>
                      {chipIsNew && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-amber-400 text-black">
                          New
                        </span>
                      )}
                      {chipFeedbackDueCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            isSelected
                              ? 'bg-red-500 text-white'
                              : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35'
                          }`}
                          title={`${chipFeedbackDueCount} past session feedback pending`}
                        >
                          {chipFeedbackDueCount} Due
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <span className="badge-emerald text-[10px] font-mono shrink-0">
                {mentees.length}/{effectiveMaxMentees} Active
              </span>

              {activeMentee.studentProfile && (() => {
                const liUrl = toSafeExternalUrl(activeMentee.studentProfile.linkedin_url);
                const ghUrl = toSafeExternalUrl(activeMentee.studentProfile.github_url);
                return (
                  <div className="w-full pt-2 mt-0.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setProfileModalOpen(true)}
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserRound size={12} />
                        <span>View Full Profile &amp; Resume</span>
                      </button>
                      {liUrl && (
                        <a
                          href={liUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-black dark:text-white inline-flex items-center gap-1 transition"
                        >
                          <Linkedin size={11} />
                          <span>LinkedIn</span>
                          <ExternalLink size={9} className="opacity-70" />
                        </a>
                      )}
                      {ghUrl && (
                        <a
                          href={ghUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-black dark:text-white inline-flex items-center gap-1 transition"
                        >
                          <Github size={11} />
                          <span>GitHub</span>
                          <ExternalLink size={9} className="opacity-70" />
                        </a>
                      )}
                    </div>
                    {!liUrl && !ghUrl && (
                      <span className="text-[10px] text-black/45 dark:text-white/45">
                        No LinkedIn or GitHub added yet
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {activeMentee ? (
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                aria-label={`View ${activeMentee.studentName} profile`}
                className="rounded-2xl p-5 bg-emerald-600 hover:bg-emerald-700 text-white relative flex flex-col justify-between text-left hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)] cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Selected Mentee
                  </span>
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                    <span>Profile</span>
                    <ArrowUpRight size={12} className="text-white" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold break-words">{activeMentee.studentName}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 min-w-0">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white break-words">
                      {activeDegreeShort}
                    </span>
                    <span className="text-xs text-white/85 shrink-0">{activeMentee.term}</span>
                    {activeMentee.studentProfile?.linkedin_url && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                        LinkedIn
                      </span>
                    )}
                    {activeMentee.studentProfile?.github_url && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-white">
                        GitHub
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ) : (
              <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Active Mentees
                  </span>
                  <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                    <ArrowUpRight size={14} className="text-white" />
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold break-words">
                    {hasMentorProfile ? `${mentees.length} / ${effectiveMaxMentees}` : 'Profile needed'}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 min-w-0">
                    {hasMentorProfile ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white break-words">
                        Awaiting matches
                      </span>
                    ) : (
                      <Link
                        to="/onboarding"
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white break-words underline"
                      >
                        Set up your mentor profile
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Mentee Sessions
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <Calendar size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold font-mono text-black dark:text-white">
                      {String(activeSummary.concludedCount).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      completed
                    </span>
                  </div>
                  <span className="text-black/25 dark:text-white/25 font-mono text-lg">/</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-black/75 dark:text-white/80">
                      {String(activeSummary.totalCount).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-semibold text-black/55 dark:text-white/55">
                      planned
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold break-words">
                    {activeMentee
                      ? `${activeSummary.concludedCount} of ${activeSummary.totalCount} with ${activeMentee.studentName.split(' ')[0]}`
                      : 'Across active pairs'}
                  </span>
                </div>
              </div>
            </div>

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Next Sync
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <Clock size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-lg font-bold font-mono text-black dark:text-white leading-snug break-words">
                  {nextSyncLabel}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-xs text-yellow-600 dark:text-yellow-400 font-semibold break-words">
                    {activeMentee?.nextSession?.topic
                      ? `${activeMentee.nextSession.topic}${
                          activeMentee.nextSession.duration_minutes
                            ? ` · ${activeMentee.nextSession.duration_minutes}m`
                            : ''
                        }`
                      : activeMentee?.nextSuggestedTopic
                        ? `AI Next: ${activeMentee.nextSuggestedTopic.title} (~${activeMentee.nextSuggestedTopic.duration}m)`
                        : 'Use Skill Radar or Mentees to book'}
                  </span>
                </div>
              </div>
            </div>

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Tasks Complete
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <Target size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold font-mono text-black dark:text-white">
                  {completionPercentage}%
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    {completedTasks} of {totalTasks} milestones met
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <MentorshipCalendarCard
            role="mentor"
            variant="compact"
            fullCalendarTo="/dashboard/mentor/mentees#schedule-calendar"
            sessions={allCalendarSessions}
            weeklySlots={mentorWeeklySlots}
            suggestedSlots={activeMentee?.suggestedSlots || []}
          />
        </div>
      </div>

      <AllotmentInbox compact />
      {showIncomingRequests && (
        <IncomingRequestsPanel compact hasFreeSchedule={hasFreeSchedule} />
      )}

      {mentees.length > 0 && activeMentee ? (
        <>
          {isNewMentee && (
            <section
              role="region"
              aria-label="Newly Allotted Mentee Setup"
              className="rounded-2xl p-5 border-2 border-amber-400/75 dark:border-amber-400/50 bg-gradient-to-r from-amber-500/12 via-emerald-500/8 to-emerald-500/15 shadow-[0_8px_28px_rgba(245,158,11,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="badge-yellow text-[10px] font-extrabold uppercase tracking-wider">
                    Newly Allotted Mentee
                  </span>
                  {activeTranscript && (
                    <span className="badge-emerald text-[10px] font-bold">
                      Transcript Calibrated
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-black dark:text-white leading-snug">
                  Personalize {activeMentee.studentName}&apos;s plan &amp; schedule your first meeting
                </h2>
                <p className="text-xs text-black/75 dark:text-white/75 leading-relaxed">
                  {activeTranscript
                    ? `Transcript synced into the Skill Spider Chart and Session Plan (${activeTranscript.customLessons.length} custom lesson module(s)). Chat with ${activeFirstName} to schedule your first meeting.`
                    : `Add ${activeFirstName}'s transcript to calibrate the Skill Spider Chart and build a custom lesson plan, then chat with ${activeFirstName} to schedule a meeting.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setTranscriptModalOpen(true)}
                  className="btn-yellow py-2.5 px-4 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md ring-2 ring-amber-400/45 cursor-pointer"
                >
                  <FileText size={14} />
                  <span>{activeTranscript ? 'Update Transcript' : 'Add Transcript'}</span>
                </button>
                <Link
                  to={scheduleChatHref}
                  className="btn-primary py-2.5 px-4 text-xs font-bold inline-flex items-center gap-1.5 shadow-md"
                >
                  <MessageSquare size={14} />
                  <span>Chat to Schedule Meeting</span>
                </Link>
                <Link
                  to={`/dashboard/mentor/mentees?plan=${activeMentee.id}`}
                  className="btn-secondary py-2.5 px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Custom Lesson Plan</span>
                </Link>
              </div>
            </section>
          )}

          {/* ══ Main Interactive Grid ══ */}
          <div className="grid lg:grid-cols-12 gap-5 items-stretch">
            {/* ── Column 1: Allotted Tasks & Milestones ── */}
            <div className="lg:col-span-7 card p-5 space-y-4 flex flex-col justify-between">
              <div className="border-b border-black/10 dark:border-white/10 pb-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-bold text-black dark:text-white text-base">
                      Allotted Tasks &amp; Milestones
                    </h2>
                    <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
                      Assign homework, track progress, and verify completed tasks for {activeMentee.studentName} between sessions.
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-expanded={isAddingTask}
                    onClick={() => {
                      setIsAddingTask((prev) => !prev);
                      setTaskError(null);
                    }}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm shrink-0 transition-all duration-300 ease-in-out ${
                      isAddingTask
                        ? 'bg-black/10 dark:bg-white/10 text-black dark:text-white border border-black/15 dark:border-white/20 hover:bg-black/15 dark:hover:bg-white/15'
                        : 'btn-primary'
                    }`}
                  >
                    <Plus
                      size={14}
                      aria-hidden="true"
                      className={`transition-transform duration-300 ease-in-out ${
                        isAddingTask ? 'rotate-45' : 'rotate-0'
                      }`}
                    />
                    <span>{isAddingTask ? 'Cancel' : 'Allot Task'}</span>
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-black/60 dark:text-white/60">
                    <span>Milestones Met</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      {completedTasks}/{totalTasks} met · {completionPercentage}%
                    </span>
                  </div>
                  <div
                    className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={completionPercentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Milestones completion progress"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${completionPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              {isAddingTask && (
                <form
                  onSubmit={handleAllotTask}
                  className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-black dark:text-white flex items-center gap-1.5">
                      <Plus size={13} className="text-emerald-500" />
                      Allot New Task to {activeMentee.studentName}
                    </span>
                    <span className="text-[10px] text-black/50 dark:text-white/50 font-mono">
                      Assigned only to this mentee
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-[1fr_220px] gap-2">
                    <input
                      type="text"
                      required
                      aria-label="Task title"
                      placeholder="Task title (e.g. Build caching benchmark)"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="input text-xs w-full"
                    />

                    {addingCustomDomain ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Custom domain"
                          placeholder="Custom domain..."
                          value={customDomainInput}
                          onChange={(e) => setCustomDomainInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomDomain();
                            }
                          }}
                          className="input text-xs flex-1 min-w-0"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomDomain}
                          className="btn-secondary py-1.5 px-2.5 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingCustomDomain(false);
                            setCustomDomainInput('');
                          }}
                          className="btn-ghost py-1.5 px-2 text-[11px] shrink-0 cursor-pointer"
                        >
                          Back
                        </button>
                      </div>
                    ) : (
                      <select
                        aria-label="Guidance domain"
                        value={selectedTaskDomain}
                        onChange={(e) => {
                          if (e.target.value === '__add_custom__') {
                            setAddingCustomDomain(true);
                          } else {
                            setNewTaskCategory(e.target.value);
                          }
                        }}
                        className="input text-xs"
                      >
                        {availableTaskDomains.map((dom) => (
                          <option key={dom} value={dom}>
                            {dom}
                          </option>
                        ))}
                        <option value="__add_custom__">+ Custom domain...</option>
                      </select>
                    )}
                  </div>

                  {taskError && (
                    <p className="text-xs text-red-600 dark:text-red-400">{taskError}</p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingTask(false)}
                      className="btn-ghost py-1.5 px-3 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="btn-primary py-1.5 px-4 text-xs font-bold cursor-pointer shadow-sm disabled:opacity-50"
                    >
                      {savingTask ? 'Saving…' : 'Confirm & Allot Task'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {activeMentee.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={task.done}
                        onClick={() => handleMarkTaskDone(task)}
                        aria-label={task.done ? 'Completed task' : `Mark ${task.title} complete`}
                        title={task.done ? 'Milestone completed' : 'Mark milestone complete'}
                        className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shrink-0 ${
                          task.done
                            ? 'bg-emerald-600 text-white shadow-xs cursor-default'
                            : 'border border-black/20 dark:border-white/30 hover:border-emerald-500 cursor-pointer'
                        }`}
                      >
                        {task.done && <Check size={14} />}
                      </button>

                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold leading-snug break-words ${
                            task.done
                              ? 'line-through text-black/40 dark:text-white/40'
                              : 'text-black dark:text-white'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          {task.due && task.due !== 'Ongoing' && task.due !== 'Current Cycle' && (
                            <span className="text-[10px] text-black/55 dark:text-white/55 break-words">
                              {task.due.length <= 28 ? `Due: ${task.due}` : task.due}
                            </span>
                          )}
                          <span className="text-[9px] font-mono px-1.5 rounded bg-black/10 dark:bg-white/10 text-black/70 dark:text-white/70 shrink-0">
                            {task.category}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-semibold shrink-0 ml-2 ${
                        task.done
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-yellow-600 dark:text-yellow-400'
                      }`}
                    >
                      {task.done ? 'Done' : 'Pending'}
                    </span>
                  </div>
                ))}

                {activeMentee.tasks.length === 0 && (
                  <div className="py-8 text-center text-xs text-black/45 dark:text-white/45">
                    No tasks allotted yet for {activeMentee.studentName}. Click &ldquo;Allot Task&rdquo; to assign one.
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-black/10 dark:border-white/10 text-xs text-black/55 dark:text-white/55">
                Student Goal:{' '}
                <strong className="text-black dark:text-white">{activeMentee.goal}</strong>
              </div>
            </div>

            {/* ── Column 2: Pending Post-Session Log + Scheduled Session ── */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {(() => {
                const pendingFeedbackSessions = activeMentee.sessions
                  .filter((s) => needsMentorPostSessionFeedback(s))
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
                      new Date(getSessionEffectiveDateIso(a) || 0).getTime(),
                  );
                const priorityFeedbackSess = pendingFeedbackSessions[0] || null;
                if (!priorityFeedbackSess) return null;
                const effIso = getSessionEffectiveDateIso(priorityFeedbackSess);
                return (
                  <section
                    aria-label="Pending Post-Session Log"
                    className="card p-5 border border-red-500/45 bg-red-500/10 dark:bg-red-500/15 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300 inline-flex items-center gap-1.5">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>Pending Post-Session Log ({pendingFeedbackSessions.length})</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35 text-[9px] font-bold uppercase tracking-wider shrink-0">
                        Feedback Pending
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-black dark:text-white break-words">
                      {priorityFeedbackSess.topic || 'Mentorship Sync'}
                      {effIso ? ` · ${formatDateTime(effIso)}` : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setPostSessionTarget({
                          session: priorityFeedbackSess,
                          studentName: activeMentee.studentName,
                        })
                      }
                      className="w-full py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <ClipboardCheck size={14} />
                      <span>Fill Post-Session Feedback</span>
                    </button>
                  </section>
                );
              })()}

              <div className="card p-5 space-y-3 w-full flex-1 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-black dark:text-white">
                      Scheduled Session
                    </h2>
                    <span
                      className={
                        activeMentee.nextSession
                          ? getSessionDisplayStatus(activeMentee.nextSession).badgeClass
                          : 'badge-black'
                      }
                    >
                      {activeMentee.nextSession
                        ? getSessionDisplayStatus(activeMentee.nextSession).label
                        : 'Unscheduled'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-base font-bold text-black dark:text-white leading-snug">
                      {activeMentee.studentName}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                      {activeMentee.nextSession?.scheduled_at
                        ? `${formatDateTime(activeMentee.nextSession.scheduled_at)}${
                            activeMentee.nextSession.duration_minutes
                              ? ` · ${activeMentee.nextSession.duration_minutes} mins`
                              : ''
                          }`
                        : 'No upcoming session booked'}
                    </p>
                    <div className="pt-1.5">
                      <p className="text-xs font-medium text-black/85 dark:text-white/90 leading-relaxed bg-black/[0.03] dark:bg-white/[0.04] p-3 rounded-xl border border-black/10 dark:border-white/10 break-words">
                        {activeMentee.nextSession?.topic ||
                          (activeMentee.nextSuggestedTopic
                            ? `AI Suggested Next Topic: ${activeMentee.nextSuggestedTopic.title} (Suggested time: ~${activeMentee.nextSuggestedTopic.duration}m)`
                            : 'Review current milestones or pick a topic from the Mentee Skill Radar below.')}
                      </p>
                    </div>
                  </div>

                  <div className="pt-1 flex flex-wrap gap-2">
                    {activeMentee.nextSession ? (
                      activeMentee.nextSession.meeting_link ? (
                        <a
                          href={activeMentee.nextSession.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-primary flex-1 py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer shadow-md"
                        >
                          <Video size={15} />
                          <span>Join Session</span>
                        </a>
                      ) : (
                        <Link
                          to="/dashboard/mentor/mentees"
                          title="Add one meeting link for this mentee; every session uses it."
                          className="btn-primary flex-1 py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold shadow-md"
                        >
                          <Video size={15} />
                          <span>Add Meeting Link</span>
                        </Link>
                      )
                    ) : (
                      <Link
                        to="/dashboard/mentor/mentees"
                        className="btn-primary flex-1 py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-bold shadow-md"
                      >
                        <Calendar size={15} />
                        <span>Schedule Session</span>
                      </Link>
                    )}
                    <Link
                      to={`/dashboard/mentor/messages?mentee=${activeMentee.id}`}
                      className="btn-secondary py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold"
                    >
                      <MessageSquare size={14} />
                      <span>Chat</span>
                    </Link>
                  </div>

                  {activeMentee.nextSession &&
                    isUpcomingPlannedSession(activeMentee.nextSession) && (
                      <div className="pt-2 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRescheduleTarget(activeMentee.nextSession)}
                          className="btn-secondary py-1.5 px-3 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarClock size={13} />
                          <span>Reschedule</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(activeMentee.nextSession)}
                          className="py-1.5 px-3 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle size={13} />
                          <span>Cancel</span>
                        </button>
                      </div>
                    )}
                </div>

                {(() => {
                  const historySessions = activeMentee.sessions
                    .filter(
                      (s) =>
                        s.id !== activeMentee.nextSession?.id &&
                        s.status !== 'cancelled' &&
                        (isConcludedSession(s) || isConfirmedScheduledSession(s)),
                    )
                    .slice()
                    .sort((a, b) => {
                      const aPending = needsMentorPostSessionFeedback(a) ? 1 : 0;
                      const bPending = needsMentorPostSessionFeedback(b) ? 1 : 0;
                      if (aPending !== bPending) return bPending - aPending;
                      return (
                        new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
                        new Date(getSessionEffectiveDateIso(a) || 0).getTime()
                      );
                    });
                  if (historySessions.length === 0) return null;
                  return (
                    <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-black dark:text-white">
                          Concluded &amp; Confirmed Sessions
                        </h3>
                        <Link
                          to="/dashboard/mentor/mentees#schedule-calendar"
                          className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          Manage &rarr;
                        </Link>
                      </div>
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {historySessions.slice(0, 4).map((sess) => {
                          const st = getSessionDisplayStatus(sess);
                          const isConcluded = isConcludedSession(sess);
                          const { concludedIso, scheduledIso, differsFromScheduled } =
                            getConcludedTiming(sess);
                          const primaryIso = isConcluded
                            ? concludedIso || sess.scheduled_at
                            : sess.scheduled_at;
                          return (
                            <div
                              key={sess.id}
                              className="p-2.5 rounded-xl border bg-black/[0.03] dark:bg-white/[0.04] border-black/10 dark:border-white/10 flex items-center justify-between gap-2.5 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p className="font-semibold break-words text-black dark:text-white">
                                  {sess.topic || 'Mentorship Sync'}
                                </p>
                                <p className="text-[11px] font-medium text-black/70 dark:text-white/75 break-words">
                                  {isConcluded ? 'Concluded: ' : ''}
                                  {primaryIso ? formatDateTime(primaryIso) : ''}
                                  {sess.duration_minutes ? ` · ${sess.duration_minutes}m` : ''}
                                </p>
                                {isConcluded && differsFromScheduled && scheduledIso && (
                                  <p className="text-[11px] text-black/60 dark:text-white/65 break-words">
                                    Scheduled: {formatDateTime(scheduledIso)}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`${st.badgeClass} text-[10px]`}>
                                  {st.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* ══ Bottom Row: Mentee Pulse & Artifact Brief + Mentee Skill Radar ══ */}
          {(() => {
            const hasSentReport = activeMentee.rawProgress.some(isFinalMentorshipReportEntry);
            const menteePortfolio = mentees.map((m) =>
              computeMenteeAttentionStatus({
                id: m.id,
                studentName: m.studentName,
                tasks: m.tasks,
                sessions: m.sessions,
                rawProgress: m.rawProgress,
              }),
            );
            return (
              <div className="space-y-3">
                {reportToast && (
                  <div className="card p-3 border-l-4 border-l-emerald-500 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {reportToast}
                  </div>
                )}
                <div className="grid lg:grid-cols-2 gap-5">
                  <SyncWorkspaceCard
                    perspective="mentor"
                    relationshipId={activeMentee.id}
                    studentProgram={activeMentee.studentProgram}
                    studentName={activeMentee.studentName}
                    studentProfile={activeMentee.studentProfile}
                    tasks={activeMentee.tasks}
                    sessions={activeMentee.sessions}
                    progressEntries={activeMentee.rawProgress}
                    nextSessionTopic={
                      activeMentee.nextSession?.topic ||
                      activeMentee.nextSuggestedTopic?.title ||
                      null
                    }
                    menteePortfolio={menteePortfolio}
                    onSelectMentee={setSelectedMenteeId}
                    onUpdated={() => refreshActiveMenteeDetails(activeMentee.id)}
                  />

                  <SkillBridgeCard
                    perspective="mentor"
                    relationshipId={activeMentee.id}
                    sessions={activeMentee.sessions}
                    progressEntries={activeMentee.rawProgress}
                    transcript={activeTranscript}
                    isNewMentee={isNewMentee}
                    guidanceDomains={activeMentee.guidanceDomains}
                    totalSessionsCount={activeSummary.totalCount}
                    completedSessionsCount={activeSummary.concludedCount}
                    refreshKey={radarRefreshKey}
                    reportAlreadySent={hasSentReport}
                    onSessionBooked={() => {
                      refreshActiveMenteeDetails(activeMentee.id);
                    }}
                    onOpenTranscriptModal={() => setTranscriptModalOpen(true)}
                    onAllotMilestone={async (ms) => {
                      await mentorshipsApi.submitProgressUpdate(activeMentee.id, {
                        goal_title: ms.title.slice(0, 255),
                        milestone: ms.domain.slice(0, 255),
                        notes: `${ms.timeframe} · ${ms.rationale}`.slice(0, 500),
                        progress_percent: 0,
                        task_completed: false,
                      });
                      await refreshActiveMenteeDetails(activeMentee.id);
                    }}
                    onSendReport={async () => {
                      const bridgeData = await mentorshipsApi
                        .getSkillBridge(activeMentee.id)
                        .catch(() => null);
                      setReportBridge(bridgeData);
                      setReportModalOpen(true);
                    }}
                  />
                </div>
              </div>
            );
          })()}
        </>
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-5 items-stretch">
            <div className="card p-4 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h2 className="font-bold text-base text-black dark:text-white">
                  No Active Mentees Allotted Yet
                </h2>
                <p className="text-xs text-black/60 dark:text-white/60 leading-relaxed">
                  Review incoming mentorship requests or pending allotments above to pair with a student. Once paired, you can allot milestones, track task progress, and inspect live skill gaps here.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/dashboard/mentor/requests" className="btn-primary py-2 px-4 text-xs font-bold">
                  Review Allotments &amp; Requests &rarr;
                </Link>
                <Link to="/dashboard/mentor/profile" className="btn-secondary py-2 px-4 text-xs font-bold">
                  Edit Mentor Availability
                </Link>
              </div>
            </div>

            <SkillBridgeCard perspective="mentor" />
          </div>
        </>
      )}

      <MentorRescheduleModal
        session={rescheduleTarget}
        suggestedSlots={activeMentee?.suggestedSlots || []}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={loadWorkspace}
      />

      <MentorCancelSessionModal
        session={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={loadWorkspace}
      />

      <MentorPostSessionModal
        session={postSessionTarget?.session || null}
        studentName={postSessionTarget?.studentName}
        onClose={() => setPostSessionTarget(null)}
        onSaved={loadWorkspace}
      />

      {activeMentee && (
        <MentorshipReportModal
          open={reportModalOpen}
          mode="send"
          relationshipId={activeMentee.id}
          studentName={activeMentee.studentName}
          targetRole={reportBridge?.target_role || activeMentee.degree}
          bridge={reportBridge}
          sessions={activeMentee.sessions}
          progressEntries={activeMentee.rawProgress}
          existingReport={activeMentee.rawProgress.find(isFinalMentorshipReportEntry) || null}
          onClose={() => setReportModalOpen(false)}
          onSent={async () => {
            await refreshActiveMenteeDetails(activeMentee.id);
            setReportToast(
              `Detailed mentorship report sent to ${activeMentee.studentName}'s dashboard.`,
            );
            setTimeout(() => setReportToast(null), 5000);
          }}
        />
      )}

      {activeMentee && (
        <MenteeTranscriptModal
          open={transcriptModalOpen}
          relationshipId={activeMentee.id}
          studentName={activeMentee.studentName}
          targetRole={activeMentee.degree}
          guidanceDomains={activeMentee.guidanceDomains}
          existingTranscript={activeTranscript}
          isNewMentee={isNewMentee}
          onClose={() => setTranscriptModalOpen(false)}
          onSaved={async () => {
            await refreshActiveMenteeDetails(activeMentee.id);
            setReportToast(
              `Transcript synced to ${activeMentee.studentName}'s Skill Spider Chart and Session Plan.`,
            );
            setTimeout(() => setReportToast(null), 5000);
          }}
          onAllotMilestone={async (ms) => {
            await mentorshipsApi.submitProgressUpdate(activeMentee.id, {
              goal_title: ms.title.slice(0, 255),
              milestone: ms.domain.slice(0, 255),
              notes: `${ms.timeframe} · ${ms.rationale}`.slice(0, 500),
              progress_percent: 0,
              task_completed: false,
            });
            await refreshActiveMenteeDetails(activeMentee.id);
          }}
        />
      )}

      {activeMentee?.studentProfile && (
        <StudentProfileModal
          open={profileModalOpen}
          student={activeMentee.studentProfile}
          pinnedArtifacts={parseSyncWorkspaceEntries(activeMentee.rawProgress).proofArtifacts}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      <MentorAssistant role="mentor" activeMenteeId={activeMentee?.id} />
    </div>
  );
}

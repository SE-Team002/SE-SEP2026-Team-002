import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Video,
} from 'lucide-react';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SkillBridgeResponse,
} from '@/api/mentorships';
import { studentsApi } from '@/api/students';
import MentorAssistant from '@/components/ai/MentorAssistant';
import MentorshipReportModal from '@/components/common/MentorshipReportModal';
import MentorshipCalendarCard, {
  type CalendarMeetingItem,
} from '@/components/dashboard/MentorshipCalendarCard';
import ProgressArcCard from '@/components/dashboard/ProgressArcCard';
import SkillBridgeCard from '@/components/dashboard/SkillBridgeCard';
import ConfirmAttendanceModal, {
  type PendingAttendanceSession,
} from '@/components/student/ConfirmAttendanceModal';
import { formatDateTime } from '@/utils/format';
import {
  extractMentorshipFeedbacks,
  isFinalMentorshipReportEntry,
  parseFinalReport,
} from '@/utils/mentorshipReport';
import { mergeProgressTasks, type DashboardTaskItem } from '@/utils/progressTasks';

interface MentorGuidance {
  mentorName: string;
  mentorRole: string;
  mentorInitial: string;
  latestNote: string;
  focusAreas: string[];
  nextSession: string;
}

export default function StudentDashboard() {
  const [metrics, setMetrics] = useState({
    totalSessions: 0,
    conductedSessions: 0,
    scheduledSessions: 0,
    attendanceRate: 0,
    nextSessionStr: 'No upcoming sessions',
  });
  const [nextSession, setNextSession] = useState<MentorshipSessionItem | null>(null);
  const [suggestedNextTopic, setSuggestedNextTopic] = useState<{ title: string; duration: number } | null>(null);
  const [relationshipId, setRelationshipId] = useState<string | undefined>(undefined);
  const [pendingAllotmentMentor, setPendingAllotmentMentor] = useState<string | null>(null);
  const [mentorGuidance, setMentorGuidance] = useState<MentorGuidance | null>(null);
  const [tasks, setTasks] = useState<DashboardTaskItem[]>([]);
  const [calendarSessions, setCalendarSessions] = useState<CalendarMeetingItem[]>([]);
  const [rawProgress, setRawProgress] = useState<ProgressEntry[]>([]);
  const [sessionsListState, setSessionsListState] = useState<MentorshipSessionItem[]>([]);
  const [finalReportEntry, setFinalReportEntry] = useState<ProgressEntry | null>(null);
  const [reportBridge, setReportBridge] = useState<SkillBridgeResponse | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [pendingSessions, setPendingSessions] = useState<PendingAttendanceSession[]>([]);
  const [modalSession, setModalSession] = useState<PendingAttendanceSession | null>(null);
  const [skillBridgeShared, setSkillBridgeShared] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [metricsData, mentorshipData] = await Promise.all([
        mentorshipsApi.getSessionMetrics().catch(() => null),
        studentsApi.getMeMentorship().catch(() => null),
      ]);

      const nextSess = metricsData?.next_session || null;
      const formattedNext = nextSess?.scheduled_at
        ? formatDateTime(nextSess.scheduled_at)
        : 'No upcoming sessions';

      if (metricsData?.metrics) {
        const m = metricsData.metrics;
        setMetrics({
          totalSessions: m.total_sessions ?? 0,
          conductedSessions: m.conducted_sessions ?? 0,
          scheduledSessions: m.scheduled_sessions ?? 0,
          attendanceRate: m.attendance_rate !== undefined ? Math.round(m.attendance_rate) : 0,
          nextSessionStr: formattedNext,
        });
      }
      setNextSession(nextSess);

      const rel = mentorshipData?.relationship || null;
      const mentor = mentorshipData?.mentor || null;

      if (mentorshipData?.pendingAllotment && mentorshipData?.pendingMentor) {
        setPendingAllotmentMentor(
          String(mentorshipData.pendingMentor.display_name || 'your assigned mentor'),
        );
      } else {
        setPendingAllotmentMentor(null);
      }

      if (mentor && rel?.id) {
        const relId = String(rel.id);
        setRelationshipId(relId);
        setSkillBridgeShared(Boolean(rel.skill_bridge_shared));

        const name = String(mentor.display_name || 'Mentor');
        const initials = name
          .split(' ')
          .filter(Boolean)
          .map((p) => p[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        const skills = Array.isArray(mentor.skills) ? (mentor.skills as string[]) : [];
        setMentorGuidance({
          mentorName: name,
          mentorRole: `${String(mentor.current_role || 'Mentor')}${
            mentor.company ? ` • ${String(mentor.company)}` : ''
          }`,
          mentorInitial: initials || 'ME',
          latestNote: String(
            rel.career_goal ||
              mentor.bio ||
              'Focus on allotted milestones and prepare discussion notes for your next sync.',
          ),
          focusAreas: skills.length ? skills.slice(0, 3) : ['Career Growth', 'Skill Building'],
          nextSession: nextSess?.scheduled_at ? formattedNext : 'To be scheduled',
        });

        const [progressList, sessionsList, planData, reportsList] = await Promise.all([
          mentorshipsApi.getProgress(relId).catch(() => []),
          mentorshipsApi.getSessions(relId).catch(() => []),
          mentorshipsApi.getSessionPlan(relId).catch(() => null),
          mentorshipsApi.getProgressReports(relId).catch(() => [] as ProgressEntry[]),
        ]);

        const combinedProgress = [...progressList];
        for (const rep of reportsList) {
          if (!combinedProgress.some((p) => p.id === rep.id)) {
            combinedProgress.push(rep);
          }
        }
        const detectedFinalReport =
          reportsList.find(isFinalMentorshipReportEntry) ||
          progressList.find(isFinalMentorshipReportEntry) ||
          null;

        setRawProgress(combinedProgress);
        setSessionsListState(sessionsList);
        setFinalReportEntry(detectedFinalReport);
        if (detectedFinalReport) {
          const bridgeData = await mentorshipsApi.getSkillBridge(relId).catch(() => null);
          setReportBridge(bridgeData);
        } else {
          setReportBridge(null);
        }

        setTasks(mergeProgressTasks(combinedProgress));
        setSuggestedNextTopic(
          planData?.next_suggested
            ? {
                title: planData.next_suggested.title,
                duration: planData.next_suggested.suggested_duration_minutes || 45,
              }
            : null,
        );
        setCalendarSessions(
          sessionsList.map((s) => ({
            ...s,
            participantName: name,
          })),
        );

        const awaiting = sessionsList
          .map((s, idx) => ({ session: s, number: idx + 1 }))
          .filter(
            ({ session }) =>
              session.mentor_confirmed &&
              !session.student_confirmed &&
              session.status !== 'cancelled',
          )
          .map(({ session, number }) => ({
            id: session.id,
            topic: session.topic || 'Mentorship Sync',
            scheduledAtIso: session.scheduled_at ?? undefined,
            mentorFeedback: (session as { mentor_feedback?: string | null }).mentor_feedback ?? null,
            meetingNumber: number,
          }));
        setPendingSessions(awaiting);
      } else {
        setRelationshipId(undefined);
        setSkillBridgeShared(false);
        setSuggestedNextTopic(null);
        setMentorGuidance(null);
        setTasks([]);
        setRawProgress([]);
        setSessionsListState([]);
        setFinalReportEntry(null);
        setReportBridge(null);
        setCalendarSessions([]);
        setPendingSessions([]);
      }
    } catch {
      // Keep safe defaults on initial failure
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.done).length;
  const taskCompletionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="p-6 pb-24 max-w-6xl mx-auto space-y-5 text-black dark:text-white">
      {/* ══ Top Hero Row: Header + 2x2 KPIs (left) & Small Top-Right Calendar ══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
                Dashboard
              </h1>
              <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
                Track sessions, allotted tasks, and upcoming availability.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/dashboard/student/mentorship"
                className="btn-primary py-2 px-3 flex items-center gap-1.5 text-xs font-bold shadow-sm"
              >
                <Plus size={14} /> Log Progress
              </Link>
              <Link to="/dashboard/student/messages" className="btn-secondary py-2 px-3 text-xs font-bold">
                Message Mentor
              </Link>
              {!relationshipId && (
                <Link to="/dashboard/student/discover" className="btn-secondary py-2 px-3 text-xs font-bold">
                  Find Mentors
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                  Total Sessions
                </span>
                <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowUpRight size={14} className="text-white" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold font-mono">
                  {String(metrics.totalSessions).padStart(2, '0')}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white">
                    {metrics.scheduledSessions > 0 ? `+${metrics.scheduledSessions} upcoming` : 'Tracked'}
                  </span>
                  <span className="text-xs text-white/80">Mentorship Cadence</span>
                </div>
              </div>
            </div>

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Conducted Sessions
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <CheckCircle2 size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold font-mono text-black dark:text-white">
                  {String(metrics.conductedSessions).padStart(2, '0')}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                    Completed
                  </span>
                  <span className="text-xs text-black/50 dark:text-white/50">
                    Verified by sign-off
                  </span>
                </div>
              </div>
            </div>

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Attendance Verification
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold font-mono text-black dark:text-white">
                  {metrics.attendanceRate}%
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                    Verified
                  </span>
                  <span className="text-xs text-black/50 dark:text-white/50">
                    {metrics.conductedSessions} syncs verified
                  </span>
                </div>
              </div>
            </div>

            <div className="card p-5 flex flex-col justify-between hover-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                  Next Session
                </span>
                <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                  <Clock size={14} className="text-black/70 dark:text-white/70" />
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold font-mono text-black dark:text-white">
                  {String(metrics.scheduledSessions).padStart(2, '0')}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-xs text-yellow-600 dark:text-yellow-400 font-semibold truncate">
                    {metrics.nextSessionStr}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <MentorshipCalendarCard
            role="student"
            variant="compact"
            fullCalendarTo="/dashboard/student/mentorship#schedule-calendar"
            sessions={calendarSessions}
          />
        </div>
      </div>

      {pendingAllotmentMentor && !relationshipId && (
        <div className="card p-4 border-l-4 border-l-amber-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
              Pending Allotment Acceptance
            </p>
            <p className="text-xs text-black/70 dark:text-white/70 mt-0.5">
              Waiting for {pendingAllotmentMentor} to accept your mentorship allotment.
            </p>
          </div>
          <Link to="/dashboard/student/requests" className="btn-secondary text-xs py-1.5 px-3 shrink-0">
            View Request Status
          </Link>
        </div>
      )}

      {pendingSessions.length > 0 && (
        <div className="card p-4 border-l-4 border-l-emerald-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={17} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-black dark:text-white">
                {pendingSessions.length} session{pendingSessions.length === 1 ? '' : 's'} awaiting your attendance confirmation
              </p>
              <p className="text-[11px] text-black/60 dark:text-white/60">
                Latest: {pendingSessions[0].topic}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModalSession(pendingSessions[0])}
            className="btn-primary py-1.5 px-3.5 text-xs font-bold shrink-0 cursor-pointer"
          >
            Confirm Attendance
          </button>
        </div>
      )}

      {finalReportEntry && relationshipId && (() => {
        const parsed = parseFinalReport(
          finalReportEntry,
          reportBridge,
          sessionsListState,
          rawProgress,
        );
        const growthDelta = parsed.finalAlignment - parsed.initialAlignment;
        const feedbackCount = extractMentorshipFeedbacks(sessionsListState, rawProgress).length;
        return (
          <div className="card p-5 border-l-4 border-l-emerald-500 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-emerald text-[10px] font-bold inline-flex items-center gap-1">
                  <Award size={11} /> Mentorship Outcome Report Received
                </span>
                <span className="badge-black text-[10px] font-mono">
                  {parsed.concludedSessions}/{parsed.totalSessions || parsed.concludedSessions} Sessions
                </span>
              </div>
              <h2 className="text-base font-bold text-black dark:text-white">
                Initial vs. Final Skill Growth Summary
              </h2>
              <p className="text-xs text-black/70 dark:text-white/75 line-clamp-2">
                {parsed.goalsAchieved || 'Review your mentorship skill growth, feedbacks, and allotted tasks.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-semibold">
                  Initial Skill Set: {parsed.initialAlignment}%
                </span>
                <span className="text-black/40 dark:text-white/40">&rarr;</span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">
                  Final Skill Set: {parsed.finalAlignment}%
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                  <TrendingUp size={12} />
                  {growthDelta >= 0 ? `+${growthDelta}%` : `${growthDelta}%`} difference
                </span>
                <span className="text-black/55 dark:text-white/55">
                  · {feedbackCount} feedback notes · {completedTasks}/{totalTasks} tasks
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="btn-primary py-2.5 px-4 text-xs font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Award size={14} />
              <span>View Detailed Report</span>
            </button>
          </div>
        );
      })()}

      {/* ══ Middle Row: Reminders + Allotted Tasks ══ */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white text-sm">Reminders</h2>
              <span className={nextSession ? 'badge-yellow' : 'badge-black'}>
                {nextSession ? 'Upcoming' : 'No Schedule'}
              </span>
            </div>

            <div className="mt-2 space-y-1">
              <h3 className="text-lg font-bold text-black dark:text-white leading-tight">
                {nextSession
                  ? `Meeting with ${mentorGuidance?.mentorName || 'Mentor'}`
                  : 'No Upcoming Meetings'}
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                {nextSession?.scheduled_at
                  ? `Scheduled: ${formatDateTime(nextSession.scheduled_at)}${
                      nextSession.duration_minutes ? ` · ${nextSession.duration_minutes}m` : ''
                    }`
                  : 'Coordinate with your mentor in Messages to schedule your next sync.'}
              </p>
              {nextSession?.topic ? (
                <p className="text-xs text-black/70 dark:text-white/70 mt-2 leading-relaxed">
                  Topic: {nextSession.topic}
                </p>
              ) : suggestedNextTopic ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-2 leading-relaxed">
                  AI Suggested Topic: {suggestedNextTopic.title} (~{suggestedNextTopic.duration}m)
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-black/10 dark:border-white/10">
            {nextSession ? (
              nextSession.meeting_link ? (
                <a
                  href={nextSession.meeting_link}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 cursor-pointer text-xs font-bold"
                >
                  <Video size={15} />
                  <span>Join Meeting</span>
                </a>
              ) : (
                <Link
                  to="/dashboard/student/mentorship"
                  className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 text-xs font-bold"
                >
                  <Video size={15} />
                  <span>View Session Details</span>
                </Link>
              )
            ) : (
              <Link
                to="/dashboard/student/messages"
                className="btn-secondary w-full py-2.5 flex items-center justify-center gap-2 text-xs font-bold"
              >
                <MessageSquare size={15} />
                <span>Open Chat</span>
              </Link>
            )}
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-black dark:text-white text-sm">Allotted Tasks</h2>
              <Link
                to="/dashboard/student/mentorship"
                className="btn-secondary py-1 px-2.5 text-[11px] flex items-center gap-1"
              >
                <Plus size={12} /> View All
              </Link>
            </div>

            {tasks.length > 0 ? (
              <div className="space-y-2 mt-2 max-h-64 overflow-y-auto pr-1">
                {tasks.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-black/5 dark:bg-white/10 flex items-center justify-center text-black dark:text-white shrink-0">
                        <Target
                          size={14}
                          className={
                            item.done
                              ? 'text-emerald-500 dark:text-emerald-400'
                              : 'text-yellow-500 dark:text-yellow-400'
                          }
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold truncate ${
                            item.done
                              ? 'line-through text-black/40 dark:text-white/40'
                              : 'text-black dark:text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[10px] text-black/45 dark:text-white/45 font-mono truncate">
                          {item.category ? `${item.category} • ` : ''}
                          {item.due}
                        </p>
                      </div>
                    </div>
                    {item.done ? (
                      <Check
                        size={14}
                        className="text-emerald-500 dark:text-emerald-400 shrink-0 ml-2"
                        aria-label="Completed"
                      />
                    ) : (
                      <span
                        className="w-2 h-2 rounded-full bg-yellow-400 shrink-0 ml-2"
                        title="Pending"
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-black/50 dark:text-white/50 space-y-1">
                <p className="font-medium">No allotted tasks yet for this cycle.</p>
                <p className="text-[11px]">
                  Tasks assigned by your mentor appear here automatically.
                </p>
              </div>
            )}
          </div>

          <Link
            to="/dashboard/student/mentorship"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline pt-3 border-t border-black/10 dark:border-white/10 text-right block mt-3"
          >
            All Tasks &amp; Sessions &rarr;
          </Link>
        </div>
      </div>

      {/* ══ Bottom Row: Mentor Guidance, Skill Radar, Task Progress ══ */}
      <div
        className={`grid gap-5 items-stretch ${
          skillBridgeShared && relationshipId ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
        }`}
      >
        <div className="card p-5 flex flex-col justify-between h-full">
          {mentorGuidance ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-emerald-500 dark:text-emerald-400" />
                  <h2 className="font-bold text-black dark:text-white text-sm">Mentor Guidance</h2>
                </div>
                <span className="badge-emerald text-[10px] font-mono">Assigned</span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs">
                    {mentorGuidance.mentorInitial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-black dark:text-white truncate">
                      {mentorGuidance.mentorName}
                    </p>
                    <p className="text-[10px] text-black/60 dark:text-white/50 truncate">
                      {mentorGuidance.mentorRole}
                    </p>
                  </div>
                </div>
                <Link
                  to="/dashboard/student/messages"
                  className="p-1.5 rounded-lg text-xs hover:bg-black/5 dark:hover:bg-white/10 text-emerald-600 dark:text-emerald-400 shrink-0 transition"
                  aria-label="Send Message to Mentor"
                >
                  <MessageSquare size={14} />
                </Link>
              </div>

              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2">
                <span className="text-[10px] font-bold text-black/70 dark:text-white/70 uppercase tracking-wider block">
                  Goal Focus
                </span>
                <p className="text-xs text-black/80 dark:text-white/80 leading-relaxed italic line-clamp-3">
                  &ldquo;{mentorGuidance.latestNote}&rdquo;
                </p>
              </div>

              <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                {mentorGuidance.focusAreas.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-emerald-500 dark:text-emerald-400" />
                  <h2 className="font-bold text-black dark:text-white text-sm">Mentor Guidance</h2>
                </div>
                <span className="badge-yellow text-[10px] font-mono">Unassigned</span>
              </div>
              <p className="text-xs text-black/60 dark:text-white/60 mb-3 leading-relaxed">
                You do not have an active mentor allotted yet. Discover alumni mentors matched to your degree track.
              </p>
              <Link
                to="/dashboard/student/discover"
                className="btn-primary py-2 px-3 text-xs flex items-center justify-center gap-1.5 font-bold"
              >
                Browse Mentors &rarr;
              </Link>
            </div>
          )}

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs text-black/50 dark:text-white/50 mt-3">
            <span className="truncate">
              Next Check-in: {mentorGuidance?.nextSession || 'Not scheduled'}
            </span>
            <Link
              to="/dashboard/student/messages"
              className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline shrink-0"
            >
              Chat &rarr;
            </Link>
          </div>
        </div>

        {skillBridgeShared && relationshipId && (
          <div className="min-w-0 h-full">
            <SkillBridgeCard
              perspective="student"
              relationshipId={relationshipId}
              sessions={sessionsListState}
              progressEntries={rawProgress}
            />
          </div>
        )}

        <ProgressArcCard
          title="Task Progress"
          badgeText={totalTasks > 0 ? 'Active Cycle' : 'No Tasks'}
          percent={taskCompletionRate}
          centerLabel={`${completedTasks} of ${totalTasks} Tasks Done`}
          completedCount={completedTasks}
          totalCount={totalTasks}
        />
      </div>

      <ConfirmAttendanceModal
        session={modalSession}
        onClose={() => setModalSession(null)}
        onConfirmed={async () => {
          setModalSession(null);
          await loadDashboard();
        }}
      />

      {finalReportEntry && relationshipId && (
        <MentorshipReportModal
          open={reportModalOpen}
          mode="view"
          relationshipId={relationshipId}
          studentName={reportBridge?.student_name || 'Your Profile'}
          mentorName={mentorGuidance?.mentorName}
          targetRole={reportBridge?.target_role || undefined}
          bridge={reportBridge}
          sessions={sessionsListState}
          progressEntries={rawProgress}
          existingReport={finalReportEntry}
          onClose={() => setReportModalOpen(false)}
        />
      )}

      <MentorAssistant role="student" />
    </div>
  );
}

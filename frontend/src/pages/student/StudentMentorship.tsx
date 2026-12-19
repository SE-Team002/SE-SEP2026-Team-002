import { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  MessageSquare,
  RefreshCw,
  TrendingUp,
  Video,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { notificationsApi, type AppNotification } from '@/api/notifications';
import { studentsApi, type BackendMentorshipRequest, type SuggestedMentorItem } from '@/api/students';
import { useOptionalAuth } from '@/context/AuthContext';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SkillBridgeResponse,
} from '@/api/mentorships';
import MentorshipReportModal from '@/components/common/MentorshipReportModal';
import MentorshipCalendarCard from '@/components/dashboard/MentorshipCalendarCard';
import ConfirmAttendanceModal, {
  type PendingAttendanceSession,
} from '@/components/student/ConfirmAttendanceModal';
import SessionAlertsBanner from '@/components/student/SessionAlertsBanner';
import SyncHistorySection from '@/components/common/SyncHistorySection';
import { formatDateTime } from '@/utils/format';
import {
  extractMentorshipFeedbacks,
  isCancelledDueToReschedule,
  isFinalMentorshipReportEntry,
  parseFinalReport,
} from '@/utils/mentorshipReport';
import { mergeProgressTasks } from '@/utils/progressTasks';
import { openProfessionalReport } from '@/utils/professionalReport';
import { studentSummaryDoc } from '@/utils/reportDocuments';
import {
  getConcludedTiming,
  getSessionDisplayStatus,
  isConcludedSession,
  isJoinSessionWindowOpen,
} from '@/utils/sessionStatus';
import {
  buildStudentSessionAlerts,
  loadDismissedSessionAlertIds,
  saveDismissedSessionAlertIds,
  type StudentSessionAlert,
} from '@/utils/studentSessionAlerts';

interface ArchivedMentorshipItem {
  relationshipId: string;
  status: string;
  mentorName: string;
  mentorRole: string;
  mentorCompany: string;
  mentorSkills: string[];
  careerGoal: string;
  submittedAt?: string | null;
  sessions: MentorshipSessionItem[];
  progress: ProgressEntry[];
  finalReportEntry: ProgressEntry | null;
  bridge: SkillBridgeResponse | null;
}

const ARCHIVE_STATUS_LABELS: Record<string, string> = {
  completed: 'Completed',
  cancelled: 'Ended / Reallotted',
  paused: 'Paused',
  closed: 'Closed',
};

const FEEDBACK_SOURCE_LABEL: Record<string, string> = {
  session_feedback: 'Session Feedback',
  session_note: 'Session Note',
  progress_report: 'Progress Report',
};

const OVERALL_PROGRESS_BADGE: Record<string, { label: string; cls: string }> = {
  excellent: {
    label: 'Excellent',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  on_track: {
    label: 'On Track',
    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  needs_attention: {
    label: 'Needs Attention',
    cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
};

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

async function fetchArchivedMentorships(
  requests: BackendMentorshipRequest[],
  activeRelId?: string,
): Promise<ArchivedMentorshipItem[]> {
  const seen = new Set<string>();
  const pastRequests = requests.filter((req) => {
    const relId = req.relationship_id ? String(req.relationship_id) : '';
    const relStatus = String(req.relationship_status || '').toLowerCase();
    if (!relId || relId === activeRelId) return false;
    if (!relStatus || relStatus === 'pending' || relStatus === 'active') return false;
    if (seen.has(relId)) return false;
    seen.add(relId);
    return true;
  });

  if (pastRequests.length === 0) return [];

  return Promise.all(
    pastRequests.map(async (req): Promise<ArchivedMentorshipItem> => {
      const relId = String(req.relationship_id);
      const [sessList, progList, reportsList] = await Promise.all([
        mentorshipsApi.getSessions(relId).catch(() => [] as MentorshipSessionItem[]),
        mentorshipsApi.getProgress(relId).catch(() => [] as ProgressEntry[]),
        mentorshipsApi.getProgressReports(relId).catch(() => [] as ProgressEntry[]),
      ]);
      const combinedProg = [...progList];
      for (const rep of reportsList) {
        if (!combinedProg.some((p) => p.id === rep.id)) {
          combinedProg.push(rep);
        }
      }
      const detectedFinal =
        reportsList.find(isFinalMentorshipReportEntry) ||
        progList.find(isFinalMentorshipReportEntry) ||
        null;
      const bridge = detectedFinal
        ? await mentorshipsApi.getSkillBridge(relId).catch(() => null)
        : null;

      return {
        relationshipId: relId,
        status: String(req.relationship_status || 'completed').toLowerCase(),
        mentorName: req.mentor?.display_name || 'Previous Mentor',
        mentorRole: req.mentor?.current_role || 'Alumni Mentor',
        mentorCompany: req.mentor?.company || '',
        mentorSkills: Array.isArray(req.mentor?.skills) ? req.mentor.skills : [],
        careerGoal: req.career_goal || req.problem_statement || '',
        submittedAt: req.admin_decided_at || req.submitted_at || null,
        sessions: sessList,
        progress: combinedProg,
        finalReportEntry: detectedFinal,
        bridge,
      };
    }),
  );
}

/** Collapsible archive of previous mentorships, reports, tasks, and feedbacks. */
function PastMentorshipsArchive({
  items,
  expanded,
  onToggle,
}: {
  items: ArchivedMentorshipItem[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const [selectedReport, setSelectedReport] = useState<ArchivedMentorshipItem | null>(null);
  if (items.length === 0) return null;

  return (
    <>
      <section aria-label="Past Mentorship Archive" className="card p-5 space-y-4">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center shrink-0">
              <Archive size={15} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm block">
                Past Mentorships Archive ({items.length})
              </span>
              <span className="text-[11px] text-black/55 dark:text-white/55 block">
                Drop down to view reports, past allotted tasks, feedbacks, and session logs from previous mentorships.
              </span>
            </div>
          </div>
          <ChevronDown
            size={16}
            className={`shrink-0 text-black/60 dark:text-white/60 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expanded && (
          <div className="space-y-4 pt-3 border-t border-black/10 dark:border-white/10">
            {items.map((arch) => {
              const archTasks = mergeProgressTasks(arch.progress, 'Previous Cycle');
              const archFeedbacks = extractMentorshipFeedbacks(arch.sessions, arch.progress);
              const concludedCount = arch.sessions.filter((s) => isConcludedSession(s)).length;
              const parsedReport = arch.finalReportEntry
                ? parseFinalReport(
                    arch.finalReportEntry,
                    arch.bridge,
                    arch.sessions,
                    arch.progress,
                  )
                : null;
              return (
                <div
                  key={arch.relationshipId}
                  className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm">{arch.mentorName}</h3>
                        <span className="badge-black text-[10px]">
                          {ARCHIVE_STATUS_LABELS[arch.status] || arch.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-black/55 dark:text-white/55 mt-0.5">
                        {arch.mentorRole}
                        {arch.mentorCompany ? ` · ${arch.mentorCompany}` : ''}
                        {arch.submittedAt ? ` · Started ${formatDateTime(arch.submittedAt)}` : ''}
                      </p>
                    </div>
                    {arch.finalReportEntry && (
                      <button
                        type="button"
                        onClick={() => setSelectedReport(arch)}
                        className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Award size={13} /> View Detailed Report
                      </button>
                    )}
                  </div>

                  {arch.careerGoal && (
                    <p className="text-xs text-black/70 dark:text-white/70">
                      Goal: {arch.careerGoal}
                    </p>
                  )}

                  {parsedReport && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Skill Growth: {parsedReport.initialAlignment}% &rarr;{' '}
                        {parsedReport.finalAlignment}%
                      </span>
                      <span className="font-mono text-black/65 dark:text-white/70">
                        {parsedReport.concludedSessions}/
                        {parsedReport.totalSessions || parsedReport.concludedSessions} sessions
                      </span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                        Past Allotted Tasks ({archTasks.length})
                      </p>
                      {archTasks.length === 0 ? (
                        <p className="text-[11px] text-black/45 dark:text-white/45">
                          No allotted tasks recorded.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {archTasks.map((t) => (
                            <div
                              key={t.id}
                              className="p-2 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium break-words">{t.title}</span>
                              <span
                                className={`text-[10px] font-semibold shrink-0 ${
                                  t.done
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {t.done ? 'Completed' : 'Pending'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                        Past Feedbacks &amp; Sessions ({archFeedbacks.length} · {concludedCount} concluded)
                      </p>
                      {archFeedbacks.length === 0 ? (
                        <p className="text-[11px] text-black/45 dark:text-white/45">
                          No session feedback notes recorded.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {archFeedbacks.map((fb) => (
                            <div
                              key={fb.id}
                              className="p-2 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-0.5"
                            >
                              <p className="font-semibold text-[11px] break-words">{fb.title}</p>
                              <p className="text-[11px] text-black/70 dark:text-white/70">
                                {fb.feedbackText}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {selectedReport && selectedReport.finalReportEntry && (
        <MentorshipReportModal
          open
          mode="view"
          relationshipId={selectedReport.relationshipId}
          studentName={selectedReport.bridge?.student_name || 'Student'}
          mentorName={selectedReport.mentorName}
          targetRole={selectedReport.bridge?.target_role || selectedReport.mentorRole}
          bridge={selectedReport.bridge}
          sessions={selectedReport.sessions}
          progressEntries={selectedReport.progress}
          existingReport={selectedReport.finalReportEntry}
          onClose={() => setSelectedReport(null)}
        />
      )}
    </>
  );
}

export default function StudentMentorship() {
  const auth = useOptionalAuth();
  const alertScopeId = auth?.user?.id || 'student';
  const location = useLocation();
  const [relationship, setRelationship] = useState<Record<string, unknown> | null>(null);
  const [mentor, setMentor] = useState<Record<string, unknown> | null>(null);
  const [pendingAllotment, setPendingAllotment] = useState<Record<string, unknown> | null>(null);
  const [pendingMentor, setPendingMentor] = useState<Record<string, unknown> | null>(null);
  const [sessions, setSessions] = useState<MentorshipSessionItem[]>([]);
  const [appNotifications, setAppNotifications] = useState<AppNotification[]>([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(() =>
    loadDismissedSessionAlertIds(alertScopeId),
  );
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [finalReportEntry, setFinalReportEntry] = useState<ProgressEntry | null>(null);
  const [reportBridge, setReportBridge] = useState<SkillBridgeResponse | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [archivedMentorships, setArchivedMentorships] = useState<ArchivedMentorshipItem[]>([]);
  const [archiveExpanded, setArchiveExpanded] = useState(false);
  const [confirmModalSession, setConfirmModalSession] =
    useState<PendingAttendanceSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const [showReallotModal, setShowReallotModal] = useState(false);
  const [reallotCategory, setReallotCategory] = useState<
    'mentor_unresponsive' | 'domain_pivot' | 'scheduling_conflict' | 'lost_contact' | 'other'
  >('scheduling_conflict');
  const [reallotReason, setReallotReason] = useState('');
  const [submittingReallot, setSubmittingReallot] = useState(false);
  const [exportingSummary, setExportingSummary] = useState(false);
  // Optional mentor the student would like next ('' = let the system match).
  const [preferredMentorId, setPreferredMentorId] = useState('');
  const [preferredOptions, setPreferredOptions] = useState<SuggestedMentorItem[]>([]);

  // Load mentors with a free slot when the form opens, best match first.
  useEffect(() => {
    if (!showReallotModal) return;
    let cancelled = false;
    const currentMentorId = mentor?.id ? String(mentor.id) : '';
    studentsApi
      .browseMentors({ available: true, per_page: 100 })
      .then((res) => {
        if (cancelled) return;
        const options = (res?.mentors || [])
          .filter((m) => String(m.id) !== currentMentorId && m.remaining_request_slots > 0)
          .sort((a, b) => (b.match_percent ?? 0) - (a.match_percent ?? 0));
        setPreferredOptions(options);
      })
      .catch(() => {
        if (!cancelled) setPreferredOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [showReallotModal, mentor?.id]);

  async function loadAll() {
    setLoading(true);
    try {
      const [data, requestsList, notifData] = await Promise.all([
        studentsApi.getMeMentorship(),
        studentsApi.getMeRequests().catch(() => [] as BackendMentorshipRequest[]),
        notificationsApi
          .list(20)
          .catch(() => ({ notifications: [] as AppNotification[], unread_count: 0, email_notifications: true })),
      ]);
      setAppNotifications(Array.isArray(notifData?.notifications) ? notifData.notifications : []);
      const rel = data.relationship || null;
      const activeRelId = rel?.id ? String(rel.id) : undefined;
      setRelationship(rel);
      setMentor(data.mentor || null);
      setPendingAllotment(data.pendingAllotment);
      setPendingMentor(data.pendingMentor);

      const archivePromise = fetchArchivedMentorships(requestsList, activeRelId).catch(() => []);

      if (activeRelId) {
        const [sessList, progList, reportsList, archived] = await Promise.all([
          mentorshipsApi.getSessions(activeRelId).catch(() => []),
          mentorshipsApi.getProgress(activeRelId).catch(() => []),
          mentorshipsApi.getProgressReports(activeRelId).catch(() => [] as ProgressEntry[]),
          archivePromise,
        ]);
        const combinedProgress = [...progList];
        for (const rep of reportsList) {
          if (!combinedProgress.some((p) => p.id === rep.id)) {
            combinedProgress.push(rep);
          }
        }
        const detectedFinal =
          reportsList.find(isFinalMentorshipReportEntry) ||
          progList.find(isFinalMentorshipReportEntry) ||
          null;
        setSessions(sessList);
        setProgress(combinedProgress);
        setFinalReportEntry(detectedFinal);
        setArchivedMentorships(archived);
        if (detectedFinal) {
          setReportBridge(await mentorshipsApi.getSkillBridge(activeRelId).catch(() => null));
        } else {
          setReportBridge(null);
        }
      } else {
        setSessions([]);
        setProgress([]);
        setFinalReportEntry(null);
        setReportBridge(null);
        setArchivedMentorships(await archivePromise);
      }
    } catch {
      setRelationship(null);
      setArchivedMentorships([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!loading && location.hash === '#schedule-calendar') {
      const el = document.getElementById('schedule-calendar');
      if (typeof el?.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [loading, location.hash]);

  async function handleConfirmSession(sessionId: string) {
    setActionError('');
    setActionMsg('');
    try {
      await mentorshipsApi.confirmAttendance(sessionId);
      setActionMsg('Attendance confirmed!');
      await loadAll();
    } catch (err) {
      setActionError(errorMessage(err, 'Unable to confirm attendance.'));
    }
  }

  async function handleRequestReallotment(e: React.FormEvent) {
    e.preventDefault();
    if (!relationship?.id) return;
    setSubmittingReallot(true);
    setActionError('');
    try {
      await mentorshipsApi.requestReallotment(
        String(relationship.id),
        reallotCategory,
        reallotReason.trim(),
        preferredMentorId || undefined,
      );
      setShowReallotModal(false);
      setReallotReason('');
      setActionMsg(
        preferredMentorId
          ? 'Reallotment request submitted. Your preferred mentor will be considered during admin review.'
          : 'Reallotment request submitted to admin review.',
      );
      setPreferredMentorId('');
    } catch (err) {
      setActionError(errorMessage(err, 'Failed to submit reallotment request.'));
    } finally {
      setSubmittingReallot(false);
    }
  }

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-4xl mx-auto">
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading mentorship details...
        </div>
      </div>
    );
  }

  if (!relationship || !mentor) {
    const pendingMentorName = pendingMentor
      ? String(pendingMentor.display_name || 'your assigned mentor')
      : null;
    return (
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4 text-black dark:text-white">
        <h1 className="text-2xl font-bold tracking-tight">My Mentorship</h1>
        {pendingAllotment && pendingMentorName ? (
          <div className="card p-8 text-center space-y-3">
            <span className="badge-yellow text-[10px] font-bold">Pending Allotment</span>
            <h2 className="font-bold text-base">Waiting for {pendingMentorName} to accept</h2>
            <p className="text-xs text-black/60 dark:text-white/60 max-w-lg mx-auto">
              Your mentorship change was approved and assigned to {pendingMentorName}. Once they accept,
              your mentorship will become active here. You cannot request another mentor while this
              allotment is pending.
            </p>
            <Link to="/dashboard/student/requests" className="btn-secondary inline-flex items-center gap-1.5 text-xs py-2 px-4">
              View request status
            </Link>
          </div>
        ) : (
          <div className="card p-8 text-center space-y-3">
            <p className="text-xs text-black/60 dark:text-white/60">
              You do not have an active mentorship yet.
            </p>
            <Link to="/dashboard/student/discover" className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4">
              Discover Mentors <ArrowRight size={13} />
            </Link>
          </div>
        )}

      <MentorshipCalendarCard
          id="schedule-calendar"
          role="student"
          sessions={sessions}
        />

      <PastMentorshipsArchive
        items={archivedMentorships}
        expanded={archiveExpanded}
        onToggle={() => setArchiveExpanded((prev) => !prev)}
      />
      </div>
    );
  }

  function handleDismissAlert(alert: StudentSessionAlert) {
    const nextDismissed = new Set(dismissedAlertIds);
    nextDismissed.add(alert.id);
    setDismissedAlertIds(nextDismissed);
    saveDismissedSessionAlertIds(alertScopeId, nextDismissed);
    if (alert.backendNotificationId) {
      setAppNotifications((prev) =>
        prev.map((n) => (n.id === alert.backendNotificationId ? { ...n, is_read: true } : n)),
      );
      notificationsApi
        .markRead(alert.backendNotificationId)
        .then(() => window.dispatchEvent(new Event('mentorlink:notifications-refresh')))
        .catch(() => undefined);
    }
  }

  const sessionAlerts = buildStudentSessionAlerts(sessions, appNotifications).filter(
    (a) => !dismissedAlertIds.has(a.id),
  );

  const allottedTasks = mergeProgressTasks(progress, 'Current Cycle');
  const feedbackItems = extractMentorshipFeedbacks(sessions, progress);

  const skills = Array.isArray(mentor.skills) ? (mentor.skills as string[]) : [];
  const calendarSessions = sessions.map((s) => ({
    ...s,
    participantName: String(mentor.display_name || 'Mentor'),
  }));

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="badge-emerald text-[10px] font-bold">Active Mentorship</span>
          <h1 className="text-2xl font-bold mt-1">{String(mentor.display_name || 'Your Mentor')}</h1>
          <p className="text-xs text-black/60 dark:text-white/60">
            {String(mentor.current_role || '')} {mentor.company ? `· ${String(mentor.company)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              setExportingSummary(true);
              setActionError('');
              try {
                const pack = await studentsApi.getMeMentorshipSummary();
                await openProfessionalReport(studentSummaryDoc(pack));
              } catch (err: unknown) {
                const message =
                  (err as { response?: { data?: { message?: string } }; message?: string })?.response
                    ?.data?.message ||
                  (err as { message?: string })?.message ||
                  'Unable to prepare your mentoring summary.';
                setActionError(message);
              } finally {
                setExportingSummary(false);
              }
            }}
            disabled={exportingSummary}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <Download size={13} /> {exportingSummary ? 'Preparing…' : 'Download summary'}
          </button>
          <button
            type="button"
            onClick={() => setShowReallotModal(true)}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw size={13} /> Request Reallotment
          </button>
          <Link to="/dashboard/student/messages" className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
            <MessageSquare size={14} /> Message Mentor
          </Link>
        </div>
      </div>

      {actionError && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{actionError}</div>}
      {actionMsg && <div className="card p-4 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{actionMsg}</div>}

      <SessionAlertsBanner alerts={sessionAlerts} onDismiss={handleDismissAlert} />

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm">Mentor Profile</h2>
        {mentor.bio ? <p className="text-xs text-black/70 dark:text-white/70">{String(mentor.bio)}</p> : null}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {finalReportEntry && Boolean(relationship?.id) && (() => {
        const parsed = parseFinalReport(finalReportEntry, reportBridge, sessions, progress);
        const delta = parsed.finalAlignment - parsed.initialAlignment;
        return (
          <div className="card p-5 border-l-4 border-l-emerald-500 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="badge-emerald text-[10px] font-bold inline-flex items-center gap-1">
                <Award size={11} /> End-of-Mentorship Detailed Report
              </span>
              <h2 className="font-bold text-sm">
                Initial Skill Set ({parsed.initialAlignment}%) &rarr; Final Skill Set ({parsed.finalAlignment}%)
              </h2>
              <p className="text-xs text-black/65 dark:text-white/65 flex items-center gap-1.5">
                <TrendingUp size={12} className="text-emerald-500" />
                {delta >= 0 ? `+${delta}% skill alignment improvement` : `${delta}% change`} ·{' '}
                {parsed.concludedSessions}/{parsed.totalSessions || parsed.concludedSessions} sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="btn-primary text-xs py-2 px-4 font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Award size={13} /> View Detailed Report
            </button>
          </div>
        );
      })()}

      <MentorshipCalendarCard
        id="schedule-calendar"
        role="student"
        sessions={calendarSessions}
        onConfirmAttendance={(sess) =>
          setConfirmModalSession({
            id: sess.id,
            topic: sess.topic || 'Mentorship Sync',
            scheduledAtIso: sess.scheduled_at ?? undefined,
            mentorFeedback: (sess as { mentor_feedback?: string | null }).mentor_feedback ?? null,
          })
        }
      />

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <CalendarDays size={15} /> Sessions ({sessions.length})
        </h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No sessions scheduled yet.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => {
              const isConcluded = isConcludedSession(s);
              const { concludedIso, scheduledIso, differsFromScheduled } = getConcludedTiming(s);
              const displayIso = isConcluded ? concludedIso || s.scheduled_at : s.scheduled_at;
              const isReschedCancel =
                s.status === 'cancelled' && isCancelledDueToReschedule(s, sessions);
              const st = isReschedCancel
                ? {
                    label: 'Rescheduled',
                    badgeClass:
                      'px-2 py-0.5 rounded-full bg-zinc-500/15 text-zinc-700 dark:bg-zinc-400/15 dark:text-zinc-300 border border-zinc-500/30 font-semibold',
                  }
                : s.status === 'cancelled'
                  ? {
                      label: 'Cancelled',
                      badgeClass:
                        'px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 font-semibold',
                    }
                  : getSessionDisplayStatus(s);
              const canJoinNow = isJoinSessionWindowOpen(s) && Boolean(s.meeting_link);
              return (
              <div key={s.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{s.topic || 'Mentorship Session'}</p>
                  <p className="text-[11px] text-black/50 dark:text-white/50">
                    {isConcluded ? 'Concluded: ' : ''}
                    {displayIso ? formatDateTime(displayIso) : ''}
                    {s.duration_minutes ? ` · ${s.duration_minutes} min` : ''}
                  </p>
                  {isConcluded && differsFromScheduled && scheduledIso && (
                    <p className="text-[10px] text-black/45 dark:text-white/45">
                      Originally scheduled: {formatDateTime(scheduledIso)}
                    </p>
                  )}
                  {(s.status === 'cancelled' || isReschedCancel) && s.notes && (
                    <p className="text-[11px] text-black/65 dark:text-white/70 mt-1 break-words">
                      {s.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canJoinNow && s.meeting_link && (
                    <a
                      href={s.meeting_link}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                    >
                      <Video size={11} /> Join Session
                    </a>
                  )}
                  {!s.student_confirmed && s.status !== 'cancelled' && s.scheduled_at && new Date(s.scheduled_at) <= new Date() && (
                    <button
                      type="button"
                      onClick={() => handleConfirmSession(s.id)}
                      className="btn-primary text-[11px] py-1 px-2.5"
                    >
                      Confirm Attendance
                    </button>
                  )}
                  <span className={`${st.badgeClass} text-[10px] flex items-center gap-1`}>
                    {isConcluded && <CheckCircle2 size={11} />} {st.label}
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {(() => {
          const completedTasks = allottedTasks.filter((t) => t.done);
          return (
            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-1.5">
                  <ClipboardCheck size={15} className="text-emerald-500" />
                  Past Allotted Tasks ({completedTasks.length})
                </h2>
                {completedTasks.length > 0 && (
                  <span className="text-[11px] font-mono text-black/55 dark:text-white/55">
                    {completedTasks.length} verified
                  </span>
                )}
              </div>
              {completedTasks.length === 0 ? (
                <p className="text-xs text-black/50 dark:text-white/50">
                  No verified completed tasks yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {completedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold break-words text-black dark:text-white">
                          {task.title}
                        </p>
                        <p className="text-[11px] text-black/55 dark:text-white/55 font-mono break-words">
                          {task.category ? `${task.category} · ` : ''}
                          {task.due}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        <Check size={10} />
                        Completed
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        <div className="card p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <MessageSquare size={15} className="text-emerald-500" />
            Past Feedbacks ({feedbackItems.length})
          </h2>
          {feedbackItems.length === 0 ? (
            <p className="text-xs text-black/50 dark:text-white/50">
              No mentor feedbacks recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {feedbackItems.map((fb) => {
                const progBadge = fb.overallProgress
                  ? OVERALL_PROGRESS_BADGE[fb.overallProgress]
                  : null;
                return (
                  <div
                    key={fb.id}
                    className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{fb.title}</p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-black/65 dark:text-white/70">
                          {FEEDBACK_SOURCE_LABEL[fb.source] || 'Feedback'}
                        </span>
                        {progBadge && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${progBadge.cls}`}>
                            {progBadge.label}
                          </span>
                        )}
                      </div>
                    </div>
                    {fb.dateIso && (
                      <p className="text-[10px] text-black/50 dark:text-white/50 font-mono">
                        {formatDateTime(fb.dateIso)}
                        {fb.durationMinutes ? ` · ${fb.durationMinutes} min` : ''}
                      </p>
                    )}
                    <p className="text-black/75 dark:text-white/80 leading-relaxed">
                      {fb.feedbackText}
                    </p>
                    {fb.secondaryText && (
                      <p className="text-[11px] text-black/55 dark:text-white/55">
                        {fb.secondaryText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {Boolean(relationship?.id) && (
        <SyncHistorySection
          id="shared-history"
          perspective="student"
          relationshipId={String(relationship.id)}
          progressEntries={progress}
          onUpdated={loadAll}
        />
      )}

      <PastMentorshipsArchive
        items={archivedMentorships}
        expanded={archiveExpanded}
        onToggle={() => setArchiveExpanded((prev) => !prev)}
      />

      {showReallotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setShowReallotModal(false)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Request Mentor Reallotment</h2>
            <form onSubmit={handleRequestReallotment} className="space-y-3 text-xs">
              <select
                value={reallotCategory}
                onChange={(e) => setReallotCategory(e.target.value as typeof reallotCategory)}
                className="input"
              >
                <option value="scheduling_conflict">Scheduling conflict</option>
                <option value="domain_pivot">Domain / career pivot</option>
                <option value="mentor_unresponsive">Mentor unresponsive</option>
                <option value="lost_contact">Lost contact</option>
                <option value="other">Other</option>
              </select>
              <textarea
                required
                rows={3}
                value={reallotReason}
                onChange={(e) => setReallotReason(e.target.value)}
                placeholder="Explain why you are requesting a reallotment (minimum 10 characters)..."
                className="input resize-none"
              />
              <div className="space-y-1">
                <label htmlFor="reallot-preferred-mentor" className="label">
                  Preferred new mentor (optional)
                </label>
                <select
                  id="reallot-preferred-mentor"
                  value={preferredMentorId}
                  onChange={(e) => setPreferredMentorId(e.target.value)}
                  className="input"
                >
                  <option value="">No preference, let the system match me</option>
                  {preferredOptions.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {[
                        m.display_name,
                        [m.current_role, m.company].filter(Boolean).join(' at '),
                        `${m.match_percent ?? 0}% match`,
                        `${m.remaining_request_slots} open`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-black/55 dark:text-white/55">
                  The admin makes the final decision and may assign another mentor.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowReallotModal(false)} className="btn-secondary py-2 px-4">Cancel</button>
                <button type="submit" disabled={submittingReallot} className="btn-primary py-2 px-4 disabled:opacity-50">
                  {submittingReallot ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmAttendanceModal
        session={confirmModalSession}
        onClose={() => setConfirmModalSession(null)}
        onConfirmed={async () => {
          setConfirmModalSession(null);
          setActionMsg('Attendance confirmed!');
          await loadAll();
        }}
      />

      {finalReportEntry && Boolean(relationship?.id) && (
        <MentorshipReportModal
          open={reportModalOpen}
          mode="view"
          relationshipId={String(relationship.id)}
          studentName={reportBridge?.student_name || 'Student'}
          mentorName={String(mentor.display_name || 'Your Mentor')}
          targetRole={reportBridge?.target_role || String(mentor.current_role || '')}
          bridge={reportBridge}
          sessions={sessions}
          progressEntries={progress}
          existingReport={finalReportEntry}
          onClose={() => setReportModalOpen(false)}
        />
      )}
    </div>
  );
}

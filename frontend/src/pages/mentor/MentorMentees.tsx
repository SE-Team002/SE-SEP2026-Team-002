import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, MessageSquare, Video,
  FileText, Plus, Check, Trash2, X, Target, ClipboardCheck
} from 'lucide-react';
import type { AssignedMentee } from '@/mock/mentorData';
import { mentorsApi, type QualitativeProgressStatus } from '@/api/mentors';
import { openAuthenticatedUpload } from '@/api/uploads';

interface MenteeSessionItem {
  id: string;
  topic: string;
  scheduledAt: string;
  status: string;
  mentorConfirmed: boolean;
  studentConfirmed: boolean;
  mentorFeedback?: string | null;
}

interface MenteeProgressReport {
  id: string;
  overallProgress: QualitativeProgressStatus;
  goalsAchieved: string;
  recommendation: string;
  createdAt: string;
}

interface LiveAssignedMentee extends AssignedMentee {
  resumeUrl?: string | null;
  sessions: MenteeSessionItem[];
  progressReports: MenteeProgressReport[];
}

const PROGRESS_BADGE: Record<QualitativeProgressStatus, { cls: string; label: string }> = {
  excellent: { cls: 'badge-emerald', label: 'Excellent' },
  on_track: { cls: 'badge-emerald', label: 'On Track' },
  needs_attention: { cls: 'badge-yellow', label: 'Needs Attention' },
};

export default function MentorMentees() {
  const [mentees, setMentees] = useState<LiveAssignedMentee[]>([]);

  // Task Allotment Modal State
  const [taskModalMenteeId, setTaskModalMenteeId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Architecture');

  // Log Session Modal State
  const [logModalMenteeId, setLogModalMenteeId] = useState<string | null>(null);
  const [logTopic, setLogTopic] = useState('');
  const [logDuration, setLogDuration] = useState('45');
  const [logNotes, setLogNotes] = useState('');

  // Attendance Feedback Modal State (Phase 4)
  const [attendanceModal, setAttendanceModal] = useState<{ menteeId: string; sessionId: string; topic: string } | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [attendanceSaving, setAttendanceSaving] = useState(false);

  // Qualitative Progress Report Modal State (Phase 4)
  const [reportModalMenteeId, setReportModalMenteeId] = useState<string | null>(null);
  const [reportStatus, setReportStatus] = useState<QualitativeProgressStatus>('on_track');
  const [goalsAchieved, setGoalsAchieved] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSaving, setReportSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadMentees() {
      try {
        const apiMentees = await mentorsApi.getMentees();
        if (Array.isArray(apiMentees) && isMounted) {
          const mapped: LiveAssignedMentee[] = await Promise.all(
            apiMentees.map(async (m: any, idx: number) => {
              const st = m.student || {};
              const rel = m.relationship || {};
              const name = st.display_name || 'Student Mentee';
              const initial = name.split(' ').map((p: string) => p[0]).join('').toUpperCase().slice(0, 2);

              let sessions: MenteeSessionItem[] = [];
              let progressReports: MenteeProgressReport[] = [];
              if (rel.id) {
                const [sessRes, repRes] = await Promise.all([
                  mentorsApi.getSessions(rel.id).catch(() => []),
                  mentorsApi.getProgressReports(rel.id).catch(() => []),
                ]);
                if (Array.isArray(sessRes)) {
                  sessions = sessRes.map((s: any) => ({
                    id: s.id,
                    topic: s.topic || 'Mentorship Sync',
                    scheduledAt: s.scheduled_at ? s.scheduled_at.split('T')[0] : 'TBD',
                    status: s.status || 'scheduled',
                    mentorConfirmed: Boolean(s.mentor_confirmed),
                    studentConfirmed: Boolean(s.student_confirmed),
                    mentorFeedback: s.mentor_feedback || null,
                  }));
                }
                if (Array.isArray(repRes)) {
                  progressReports = repRes.map((r: any) => ({
                    id: r.id,
                    overallProgress: r.overall_progress || 'on_track',
                    goalsAchieved: r.goals_achieved || '',
                    recommendation: r.recommendation || '',
                    createdAt: r.created_at ? r.created_at.split('T')[0] : 'Recent',
                  }));
                }
              }

              const unconfirmed = sessions.some((s) => !s.mentorConfirmed && s.status !== 'cancelled');
              const latestStatus = progressReports[0]?.overallProgress;
              return {
                id: rel.id || `m-backend-${idx}`,
                studentName: name,
                roll: st.email || st.cohort || 'IITM BS',
                degree: st.program ? `${st.program}${st.academic_level ? ' (' + st.academic_level + ')' : ''}` : 'BS Degree',
                term: st.academic_level || 'Degree Level',
                cgpa: 8.7,
                initial: initial || 'SM',
                avatarColor: idx % 2 === 0 ? 'bg-emerald-600' : 'bg-yellow-500',
                goal: st.mentoring_needs || st.career_interests?.join(', ') || 'Career transition & mentoring',
                startDate: rel.started_at ? rel.started_at.split('T')[0] : 'Recent',
                meetingCount: m.session_summary?.completed || 0,
                nextMeeting: sessions.find((s) => s.status === 'scheduled')?.scheduledAt || 'To be scheduled',
                meetingTime: 'Google Meet',
                pendingMeetingConfirm: unconfirmed,
                status: latestStatus === 'needs_attention' ? 'Review Needed' : 'On Track',
                unreadCount: 0,
                tasks: [],
                messages: [],
                resumeUrl: st.resume_url || null,
                sessions,
                progressReports,
              };
            })
          );
          if (isMounted) setMentees(mapped);
          return;
        }
      } catch (err) {
        console.warn('Could not fetch mentees from backend', err);
      }
      if (isMounted) setMentees([]);
    }

    loadMentees();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleConfirmAttendanceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!attendanceModal) return;
    const notes = feedbackNotes.trim();
    if (!notes) {
      setAttendanceError('Guidance feedback notes are required when confirming attendance.');
      return;
    }

    setAttendanceSaving(true);
    setAttendanceError(null);
    try {
      const res = await mentorsApi.confirmAttendance(attendanceModal.sessionId, {
        confirmed: true,
        feedback_notes: notes,
      });
      const updatedSess = res?.session;
      setMentees((prev) =>
        prev.map((m) => {
          if (m.id !== attendanceModal.menteeId) return m;
          const nextSessions = m.sessions.map((s) =>
            s.id === attendanceModal.sessionId
              ? {
                  ...s,
                  mentorConfirmed: true,
                  status: updatedSess?.status || s.status,
                  mentorFeedback: updatedSess?.mentor_feedback || notes,
                }
              : s
          );
          return {
            ...m,
            meetingCount: nextSessions.filter((s) => s.status === 'completed').length,
            pendingMeetingConfirm: nextSessions.some((s) => !s.mentorConfirmed && s.status !== 'cancelled'),
            sessions: nextSessions,
          };
        })
      );
      setAttendanceModal(null);
      setFeedbackNotes('');
    } catch (err: any) {
      setAttendanceError(err.response?.data?.message || 'Failed to confirm session attendance.');
    } finally {
      setAttendanceSaving(false);
    }
  }

  async function handleSubmitProgressReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportModalMenteeId) return;
    if (!goalsAchieved.trim() || !recommendation.trim()) {
      setReportError('Please enter both goals achieved and your recommendation.');
      return;
    }

    setReportSaving(true);
    setReportError(null);
    try {
      const res = await mentorsApi.createProgressReport(reportModalMenteeId, {
        overall_progress: reportStatus,
        goals_achieved: goalsAchieved.trim(),
        recommendation: recommendation.trim(),
      });
      const created = res?.report;
      setMentees((prev) =>
        prev.map((m) =>
          m.id === reportModalMenteeId
            ? {
                ...m,
                status: reportStatus === 'needs_attention' ? 'Review Needed' : 'On Track',
                progressReports: [
                  {
                    id: created?.id || `rep-${Date.now()}`,
                    overallProgress: reportStatus,
                    goalsAchieved: goalsAchieved.trim(),
                    recommendation: recommendation.trim(),
                    createdAt: created?.created_at ? created.created_at.split('T')[0] : 'Today',
                  },
                  ...m.progressReports,
                ],
              }
            : m
        )
      );
      setReportModalMenteeId(null);
      setGoalsAchieved('');
      setRecommendation('');
      setReportStatus('on_track');
    } catch (err: any) {
      setReportError(err.response?.data?.message || 'Could not submit progress report.');
    } finally {
      setReportSaving(false);
    }
  }

  async function handleSaveSessionLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTopic.trim() || !logModalMenteeId) return;

    if (logModalMenteeId.includes('-') && logModalMenteeId.length > 30) {
      try {
        const res = await mentorsApi.createSession(logModalMenteeId, {
          topic: logTopic.trim(),
          scheduled_at: new Date(Date.now() + 86400000).toISOString(),
          duration_minutes: Number(logDuration) || 45,
          notes: logNotes.trim(),
        });
        const created = res?.session;
        if (created?.id) {
          setMentees((prev) =>
            prev.map((m) =>
              m.id === logModalMenteeId
                ? {
                    ...m,
                    pendingMeetingConfirm: true,
                    nextMeeting: created.scheduled_at ? created.scheduled_at.split('T')[0] : m.nextMeeting,
                    sessions: [
                      ...m.sessions,
                      {
                        id: created.id,
                        topic: created.topic,
                        scheduledAt: created.scheduled_at ? created.scheduled_at.split('T')[0] : 'Upcoming',
                        status: created.status || 'scheduled',
                        mentorConfirmed: false,
                        studentConfirmed: false,
                        mentorFeedback: null,
                      },
                    ],
                  }
                : m
            )
          );
        }
      } catch (err) {
        console.warn('API createSession failed', err);
      }
    }
    setLogModalMenteeId(null);
    setLogTopic('');
    setLogNotes('');
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !taskModalMenteeId) return;

    if (taskModalMenteeId.includes('-') && taskModalMenteeId.length > 30) {
      try {
        await mentorsApi.createProgressUpdate(taskModalMenteeId, {
          goal_title: newTaskTitle.trim(),
          milestone: newTaskCategory,
          notes: newTaskDue.trim() || 'Upcoming Review',
          task_completed: false,
          progress_percent: 0,
        });
      } catch (err) {
        console.warn('Failed to allot task to backend', err);
      }
    }

    setMentees((prev) =>
      prev.map((m) =>
        m.id === taskModalMenteeId
          ? {
              ...m,
              tasks: [
                ...m.tasks,
                {
                  id: `task-${Date.now()}`,
                  title: newTaskTitle.trim(),
                  due: newTaskDue.trim() || 'Upcoming Review',
                  category: newTaskCategory,
                  done: false,
                },
              ],
            }
          : m
      )
    );

    setTaskModalMenteeId(null);
    setNewTaskTitle('');
    setNewTaskDue('');
  }

  function handleToggleTask(menteeId: string, taskId: string) {
    setMentees((prev) =>
      prev.map((m) =>
        m.id === menteeId
          ? {
              ...m,
              tasks: m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : m
      )
    );
  }

  function handleDeleteTask(menteeId: string, taskId: string) {
    setMentees((prev) =>
      prev.map((m) =>
        m.id === menteeId
          ? {
              ...m,
              tasks: m.tasks.filter((t) => t.id !== taskId),
            }
          : m
      )
    );
  }

  const targetTaskMentee = mentees.find((m) => m.id === taskModalMenteeId);
  const targetLogMentee = mentees.find((m) => m.id === logModalMenteeId);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">
            My Mentee Roster
          </h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Active dedicated mentees &bull; Allot individual tasks, track milestones, and verify sessions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge-emerald text-xs">
            {mentees.length} Active Mentees Allotted
          </span>
        </div>
      </div>

      {/* Mentees Cards */}
      <div className="space-y-6">
        {mentees.map((mentee) => {
          const completedCount = mentee.tasks.filter((t) => t.done).length;
          const totalCount = mentee.tasks.length;
          const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

          return (
            <div key={mentee.id} className="card p-6 space-y-5 hover-lift">
              {/* Mentee Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-white text-xl shrink-0 ${mentee.avatarColor} shadow-md`}>
                    {mentee.initial}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-black dark:text-white text-lg tracking-tight">
                        {mentee.studentName}
                      </h3>
                      <span className="text-xs text-black/50 dark:text-white/50 font-mono">
                        ({mentee.roll})
                      </span>
                      <span className="badge-emerald text-[10px]">
                        {mentee.term}
                      </span>
                    </div>

                    <p className="text-xs text-black/70 dark:text-white/70 mt-1">
                      <strong className="text-black dark:text-white">{mentee.degree}</strong>
                    </p>

                    <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                      <strong>Career Goal:</strong> {mentee.goal}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {mentee.resumeUrl && (
                    <button
                      type="button"
                      onClick={() => openAuthenticatedUpload(mentee.resumeUrl!)}
                      className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText size={14} className="text-emerald-500" />
                      <span>View CV</span>
                    </button>
                  )}
                  <Link
                    to={`/dashboard/mentor/messages?mentee=${mentee.id}`}
                    className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <MessageSquare size={14} />
                    <span>Chat with {mentee.studentName.split(' ')[0]}</span>
                  </Link>

                  <a
                    href="https://meet.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video size={14} className="text-emerald-500" />
                    <span>Meet</span>
                  </a>
                </div>
              </div>

              {/* Mentee Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-black/10 dark:border-white/10 text-center">
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Allotted On</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.startDate}</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Sessions Held</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.meetingCount} Completed</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Next Meeting</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.nextMeeting}</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Task Progress</p>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">{pct}% ({completedCount}/{totalCount})</p>
                </div>
              </div>

              {/* Tasks Allotted to this Specific Mentee */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target size={15} className="text-emerald-500" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                      Tasks Allotted to {mentee.studentName}
                    </h4>
                    <span className="text-[10px] font-mono text-black/40 dark:text-white/40">
                      ({completedCount}/{totalCount} Completed)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTaskModalMenteeId(mentee.id)}
                    className="btn-secondary py-1 px-2.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Allot New Task</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {mentee.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2 group hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(mentee.id, task.id)}
                          aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                          className={`w-5 h-5 rounded-md flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                            task.done
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'border border-black/20 dark:border-white/30 hover:border-emerald-500'
                          }`}
                        >
                          {task.done && <Check size={12} />}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${task.done ? 'line-through text-black/40 dark:text-white/40' : 'text-black dark:text-white'}`}>
                            {task.title}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] text-black/40 dark:text-white/40 font-mono mt-0.5">
                            <span>Due: {task.due}</span>
                            <span>&bull;</span>
                            <span>{task.category}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteTask(mentee.id, task.id)}
                        aria-label="Delete task"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-black/40 hover:text-red-500 dark:text-white/40 dark:hover:text-red-400 transition cursor-pointer shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}

                  {mentee.tasks.length === 0 && (
                    <div className="col-span-2 py-4 text-center text-xs text-black/40 dark:text-white/40">
                      No tasks currently allotted. Click &ldquo;Allot New Task&rdquo; to assign one.
                    </div>
                  )}
                </div>
              </div>

              {/* Scheduled & Logged Sessions (Phase 4 Attendance Feedback) */}
              {mentee.sessions.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/70">
                    Sessions &amp; Guidance Feedback
                  </h4>
                  <div className="space-y-2">
                    {mentee.sessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-black dark:text-white">{sess.topic}</span>
                            <span className="text-[10px] font-mono text-black/45 dark:text-white/45">{sess.scheduledAt}</span>
                            <span className={sess.status === 'completed' ? 'badge-emerald text-[10px]' : 'badge-yellow text-[10px]'}>
                              {sess.status === 'completed' ? 'Verified' : sess.mentorConfirmed ? 'Awaiting Student' : 'Pending Mentor Confirmation'}
                            </span>
                          </div>
                          {sess.mentorFeedback && (
                            <p className="text-[11px] text-black/75 dark:text-white/75">
                              <strong>Your feedback:</strong> {sess.mentorFeedback}
                            </p>
                          )}
                        </div>
                        {!sess.mentorConfirmed && sess.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setAttendanceModal({ menteeId: mentee.id, sessionId: sess.id, topic: sess.topic });
                              setFeedbackNotes('');
                              setAttendanceError(null);
                            }}
                            className="btn-yellow text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0 cursor-pointer font-bold"
                          >
                            <CheckCircle2 size={13} />
                            <span>Confirm &amp; Add Feedback</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Qualitative Progress Reports (Phase 4) */}
              {mentee.progressReports.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/70">
                    Qualitative Progress Reports
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {mentee.progressReports.slice(0, 4).map((rep) => {
                      const badge = PROGRESS_BADGE[rep.overallProgress] || PROGRESS_BADGE.on_track;
                      return (
                        <div
                          key={rep.id}
                          className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`${badge.cls} text-[10px]`}>{badge.label}</span>
                            <span className="text-[10px] font-mono text-black/45 dark:text-white/45">{rep.createdAt}</span>
                          </div>
                          <p className="text-black/85 dark:text-white/85"><strong>Achieved:</strong> {rep.goalsAchieved}</p>
                          <p className="text-black/65 dark:text-white/65"><strong>Recommendation:</strong> {rep.recommendation}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Session & Report Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10 dark:border-white/10">
                <span className="text-xs text-black/60 dark:text-white/60 font-medium flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-500" />
                  <span>{mentee.meetingCount} session{mentee.meetingCount === 1 ? '' : 's'} verified</span>
                </span>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReportModalMenteeId(mentee.id);
                      setReportError(null);
                    }}
                    className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardCheck size={13} />
                    <span>Submit Progress Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogModalMenteeId(mentee.id)}
                    className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={13} />
                    <span>Schedule Session</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ══ Allot Task Modal ══ */}
      {taskModalMenteeId && targetTaskMentee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl animate-in zoom-in-95">
            <button
              onClick={() => setTaskModalMenteeId(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">
                Allot Task to {targetTaskMentee.studentName}
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                This task will be assigned specifically to this mentee&apos;s milestone tracker.
              </p>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3">
              <div>
                <label className="label">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement Dockerized API & benchmark latency"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Due Date</label>
                  <input
                    type="text"
                    placeholder="e.g. Nov 30, 2026"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="input text-xs"
                  />
                </div>

                <div>
                  <label className="label">Category</label>
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value)}
                    className="input text-xs"
                  >
                    <option value="Architecture">Architecture</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Interview">Interview Prep</option>
                    <option value="Database">Database / Cache</option>
                    <option value="Systems">Systems &amp; Kernel</option>
                    <option value="Career">Career &amp; Resume</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalMenteeId(null)}
                  className="btn-ghost py-2 px-3 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer shadow-md"
                >
                  Allot Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Log Session Modal ══ */}
      {logModalMenteeId && targetLogMentee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl animate-in zoom-in-95">
            <button
              onClick={() => setLogModalMenteeId(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">
                Log Mentorship Session &bull; {targetLogMentee.studentName}
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Voluntary IIT Madras Mentorship Verification
              </p>
            </div>

            <form onSubmit={handleSaveSessionLog} className="space-y-3">
              <div>
                <label className="label">Discussion Topic</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed Cache Design & Mock Technical Round"
                  value={logTopic}
                  onChange={(e) => setLogTopic(e.target.value)}
                  className="input text-xs"
                />
              </div>

              <div>
                <label className="label">Duration (minutes)</label>
                <select
                  value={logDuration}
                  onChange={(e) => setLogDuration(e.target.value)}
                  className="input text-xs font-mono"
                >
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                  <option value="90">90 minutes</option>
                </select>
              </div>

              <div>
                <label className="label">Action Items / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Milestones agreed for next review..."
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  className="input text-xs resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLogModalMenteeId(null)}
                  className="btn-ghost py-2 px-3 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer shadow-md"
                >
                  Save &amp; Verify Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Attendance & Feedback Modal (Phase 4) ══ */}
      {attendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setAttendanceModal(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">Confirm Attendance &amp; Feedback</h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{attendanceModal.topic}</p>
            </div>
            <form onSubmit={handleConfirmAttendanceSubmit} className="space-y-3">
              {attendanceError && (
                <p className="text-xs text-rose-500 font-medium">{attendanceError}</p>
              )}
              <div>
                <label className="label">Guidance Feedback Notes *</label>
                <textarea
                  required
                  rows={3}
                  value={feedbackNotes}
                  onChange={(e) => setFeedbackNotes(e.target.value)}
                  placeholder="Share actionable guidance and observations from this session..."
                  className="input text-xs resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setAttendanceModal(null)} className="btn-ghost py-2 px-3 text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={attendanceSaving} className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer disabled:opacity-50">
                  {attendanceSaving ? 'Confirming...' : 'Confirm Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Qualitative Progress Report Modal (Phase 4) ══ */}
      {reportModalMenteeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setReportModalMenteeId(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">Submit Qualitative Progress Report</h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Qualitative status and coaching guidance (no numeric ratings).
              </p>
            </div>
            <form onSubmit={handleSubmitProgressReport} className="space-y-3">
              {reportError && (
                <p className="text-xs text-rose-500 font-medium">{reportError}</p>
              )}
              <div>
                <label className="label">Overall Progress Status *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['on_track', 'needs_attention', 'excellent'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setReportStatus(statusKey)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        reportStatus === statusKey
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70'
                      }`}
                    >
                      {PROGRESS_BADGE[statusKey].label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Goals Achieved *</label>
                <textarea
                  required
                  rows={2}
                  value={goalsAchieved}
                  onChange={(e) => setGoalsAchieved(e.target.value)}
                  placeholder="Milestones and deliverables completed so far..."
                  className="input text-xs resize-none"
                />
              </div>
              <div>
                <label className="label">Mentor Recommendation *</label>
                <textarea
                  required
                  rows={2}
                  value={recommendation}
                  onChange={(e) => setRecommendation(e.target.value)}
                  placeholder="Recommended focus areas for upcoming weeks..."
                  className="input text-xs resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setReportModalMenteeId(null)} className="btn-ghost py-2 px-3 text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={reportSaving} className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer disabled:opacity-50">
                  {reportSaving ? 'Saving...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

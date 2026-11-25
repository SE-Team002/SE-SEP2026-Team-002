import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import { apiClient } from '@/api/client';
import ConfirmAttendanceModal, { type PendingAttendanceSession } from '@/components/student/ConfirmAttendanceModal';
import {
  Calendar, CheckCircle2, Clock, ArrowUpRight,
  Video, Sparkles, Target, Zap, Play, Pause, Square,
  Plus, Check, ChevronRight, FileText, Code2, Cpu, ShieldCheck,
  MessageSquare
} from 'lucide-react';

interface MentorGuidance {
  mentorName: string;
  mentorRole: string;
  mentorInitial: string;
  affiliation: string;
  latestNote: string;
  focusAreas: string[];
  nextSession: string;
}

interface UpcomingSession {
  topic: string;
  scheduledAt: string;
}

interface TaskItem {
  id: string;
  title: string;
  due: string;
  done: boolean;
}

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const [metrics, setMetrics] = useState({
    totalSessions: 0,
    conductedSessions: 0,
    attendanceRate: 100,
    nextSessionStr: 'No upcoming sessions',
  });
  const [mentorGuidance, setMentorGuidance] = useState<MentorGuidance | null>(null);
  const [upcomingSession, setUpcomingSession] = useState<UpcomingSession | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [pendingConfirmSession, setPendingConfirmSession] = useState<PendingAttendanceSession | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      try {
        // Fetch session metrics
        const metricsRes = await apiClient.get('/dashboard/me/session-metrics');
        const metricData = metricsRes.data?.data;
        if (metricData?.metrics && isMounted) {
          const m = metricData.metrics;
          const nextSess = metricData.next_session;
          setMetrics({
            totalSessions: m.total_sessions ?? 0,
            conductedSessions: m.conducted_sessions ?? 0,
            attendanceRate: m.attendance_rate !== undefined ? Math.round(m.attendance_rate) : 100,
            nextSessionStr: nextSess?.scheduled_at
              ? new Date(nextSess.scheduled_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'No upcoming sessions',
          });

          if (nextSess?.scheduled_at) {
            setUpcomingSession({
              topic: nextSess.topic || 'Mentorship Sync',
              scheduledAt: new Date(nextSess.scheduled_at).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            });
          }
        }
      } catch (err) {
        console.warn('Dashboard metrics fetch error', err);
      }

      try {
        // Fetch active mentorship
        const mentorshipData = await studentsApi.getActiveMentorship();
        if (mentorshipData?.mentor && isMounted) {
          const mentor = mentorshipData.mentor;
          const name = mentor.display_name || 'Mentor';
          const initials = name
            .split(' ')
            .map((p: string) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          setMentorGuidance({
            mentorName: name,
            mentorRole: `${mentor.current_role || 'Mentor'}${mentor.company ? ' • ' + mentor.company : ''}`,
            mentorInitial: initials || 'ME',
            affiliation: `${mentor.category || 'MentorLink Mentor'} • Skill-Matched`,
            latestNote: mentorshipData.mentorship?.career_goal || 'Focus on milestone tasks and prepare your discussion points.',
            focusAreas: mentor.skills?.length ? mentor.skills.slice(0, 3) : ['Career Growth', 'Skill Building'],
            nextSession: upcomingSession?.scheduledAt || 'To be scheduled',
          });

          // Fetch progress updates & pending attendance confirmations
          if (mentorshipData.mentorship?.id) {
            try {
              const [res, sessionsList] = await Promise.all([
                apiClient.get(`/mentorships/${mentorshipData.mentorship.id}/progress`).catch(() => null),
                mentorsApi.getSessions(mentorshipData.mentorship.id).catch(() => []),
              ]);
              const pList = res?.data?.data?.progress_updates || [];
              if (Array.isArray(pList) && pList.length > 0 && isMounted) {
                setTasks(
                  pList.map((p: any) => ({
                    id: p.id,
                    title: p.goal_title || p.milestone || 'Mentorship Milestone',
                    due: p.created_at ? p.created_at.split('T')[0] : 'Current Cycle',
                    done: Boolean(p.task_completed),
                  }))
                );
              }
              if (Array.isArray(sessionsList) && isMounted) {
                const pendingIdx = sessionsList.findIndex(
                  (s: any) => s.mentor_confirmed && !s.student_confirmed
                );
                if (pendingIdx >= 0) {
                  const s = sessionsList[pendingIdx];
                  setPendingConfirmSession({
                    id: s.id,
                    topic: s.topic || 'Mentorship Sync',
                    scheduledAtIso: s.scheduled_at,
                    mentorFeedback: s.mentor_feedback || null,
                    meetingNumber: pendingIdx + 1,
                  });
                }
              }
            } catch (pErr) {
              console.warn('Progress updates fetch error', pErr);
            }
          }
        }
      } catch (err) {
        console.warn('Dashboard mentorship fetch error', err);
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.done).length;
  const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
          Dashboard
        </h1>
        <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
          Plan, prioritize, and track your mentorship sessions with ease.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/90">Total Sessions</span>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-white" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono">{String(metrics.totalSessions).padStart(2, '0')}</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white">
                +4
              </span>
              <span className="text-xs text-white/80">Active Program Cadence</span>
            </div>
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Conducted Sessions</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">{String(metrics.conductedSessions).padStart(2, '0')}</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                +2
              </span>
              <span className="text-xs text-black/50 dark:text-white/50">Verified by mutual sign-off</span>
            </div>
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Attendance Verification</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">{metrics.attendanceRate}%</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                Verified
              </span>
              <span className="text-xs text-black/50 dark:text-white/50">{metrics.conductedSessions} syncs verified</span>
            </div>
          </div>
        </div>

        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Next Session</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">01</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-yellow-500 dark:text-yellow-400 font-semibold">{metrics.nextSessionStr}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link to="/dashboard/student/mentorship" className="btn-primary py-2 px-3.5 flex items-center gap-1.5 text-xs font-bold">
          <Plus size={14} /> Log Progress
        </Link>
        <Link to="/dashboard/student/messages" className="btn-secondary py-2 px-3.5 text-xs">
          Message Mentor
        </Link>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Reminders</h3>
              <span className={upcomingSession ? 'badge-yellow' : 'badge-black'}>
                {upcomingSession ? 'Upcoming' : 'No Schedule'}
              </span>
            </div>

            <div className="mt-2 space-y-1">
              <h4 className="text-lg font-bold text-black dark:text-white leading-tight">
                {upcomingSession ? `Meeting with ${mentorGuidance?.mentorName || 'Mentor'}` : 'No Upcoming Meetings'}
              </h4>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                {upcomingSession ? `Scheduled: ${upcomingSession.scheduledAt}` : 'Coordinate with your mentor in Messages to schedule your next session.'}
              </p>
              {upcomingSession && (
                <p className="text-xs text-black/70 dark:text-white/70 mt-2 leading-relaxed">
                  Topic: {upcomingSession.topic}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-black/10 dark:border-white/10">
            {upcomingSession ? (
              <a
                href="https://meet.google.com"
                target="_blank"
                rel="noreferrer"
                className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Video size={15} />
                <span>Start Meeting</span>
              </a>
            ) : (
              <Link
                to="/dashboard/student/messages"
                className="btn-secondary w-full py-2.5 flex items-center justify-center gap-2"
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
              <h3 className="font-bold text-black dark:text-white text-sm">Allotted Tasks</h3>
              <Link to="/dashboard/student/mentorship" className="btn-secondary py-1 px-2.5 text-[11px] flex items-center gap-1">
                <Plus size={12} /> New
              </Link>
            </div>

            {tasks.length > 0 ? (
              <div className="space-y-2 mt-2">
                {tasks.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-black/5 dark:bg-white/10 flex items-center justify-center text-black dark:text-white shrink-0">
                        <Target size={14} className={item.done ? 'text-emerald-500 dark:text-emerald-400' : 'text-yellow-500 dark:text-yellow-400'} />
                      </div>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold truncate ${item.done ? 'line-through text-black/40 dark:text-white/40' : 'text-black dark:text-white'}`}>
                          {item.title}
                        </p>
                        <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">
                          Target date: {item.due}
                        </p>
                      </div>
                    </div>
                    {item.done ? (
                      <Check size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0 ml-2" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0 ml-2" />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-black/50 dark:text-white/50 space-y-1">
                <p className="font-medium">No tasks logged for this cycle.</p>
                <p className="text-[11px]">Tasks assigned by your mentor will show up here.</p>
              </div>
            )}
          </div>

          <Link
            to="/dashboard/student/mentorship"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline pt-3 border-t border-black/10 dark:border-white/10 text-right block"
          >
            All Tasks &rarr;
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-5 flex flex-col justify-between">
          {mentorGuidance ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-emerald-500 dark:text-emerald-400" />
                  <h3 className="font-bold text-black dark:text-white text-sm">Mentor Guidance</h3>
                </div>
                <span className="badge-emerald text-[10px] font-mono">Assigned</span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs">
                    {mentorGuidance.mentorInitial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-black dark:text-white truncate">{mentorGuidance.mentorName}</p>
                    <p className="text-[10px] text-black/60 dark:text-white/50 truncate">{mentorGuidance.mentorRole}</p>
                  </div>
                </div>
                <Link
                  to="/dashboard/student/messages"
                  className="p-1.5 rounded-lg text-xs hover:bg-black/5 dark:hover:bg-white/10 text-emerald-600 dark:text-emerald-400 shrink-0 transition"
                  title="Send Message"
                >
                  <MessageSquare size={14} />
                </Link>
              </div>

              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-black/70 dark:text-white/70 uppercase tracking-wider">Goal Focus</span>
                </div>
                <p className="text-xs text-black/80 dark:text-white/80 leading-relaxed italic">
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
                  <h3 className="font-bold text-black dark:text-white text-sm">Mentor Guidance</h3>
                </div>
                <span className="badge-yellow text-[10px] font-mono">Unassigned</span>
              </div>
              <p className="text-xs text-black/60 dark:text-white/60 mb-3 leading-relaxed">
                You do not have an active mentor allotted yet. Discover and connect with mentors matched to your degree track.
              </p>
              <Link to="/dashboard/student/discover" className="btn-primary py-2 px-3 text-xs flex items-center justify-center gap-1.5 font-bold">
                Browse Mentors &rarr;
              </Link>
            </div>
          )}

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-black/50 dark:text-white/50 mt-3">
            <span>Next Check-in: {mentorGuidance?.nextSession || 'Not scheduled'}</span>
            <Link to="/dashboard/student/messages" className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
              Chat &rarr;
            </Link>
          </div>
        </div>

        <div className="card p-5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between mb-1">
            <h3 className="font-bold text-black dark:text-white text-sm">Task Progress</h3>
            <span className="badge-emerald text-[10px]">{totalTasks > 0 ? 'Active Cycle' : 'No Tasks'}</span>
          </div>

          <div className="relative w-48 h-28 flex flex-col items-center justify-end my-2">
            <svg className="w-48 h-28" viewBox="0 0 200 110">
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
                strokeDashoffset={251.2 * (1 - taskCompletionRate / 100)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute bottom-2 flex flex-col items-center">
              <span className="text-3xl font-black text-black dark:text-white leading-none">
                {taskCompletionRate}%
              </span>
              <span className="text-[10px] text-black/50 dark:text-white/50 font-bold tracking-wider mt-1 uppercase">
                {completedTasks} of {totalTasks} Tasks Done
              </span>
            </div>
          </div>

          <div className="w-full pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-center gap-4 text-[11px] text-black/60 dark:text-white/60">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Completed ({completedTasks})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              Pending ({totalTasks - completedTasks})
            </span>
          </div>
        </div>

        <div className="tracker-card rounded-2xl p-5 bg-gradient-to-br from-emerald-950 via-zinc-950 to-black border border-emerald-500/40 text-white flex flex-col justify-between relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)]">
          <svg
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            viewBox="0 0 300 200"
            preserveAspectRatio="none"
          >
            <path d="M0,60 Q75,30 150,60 T300,60" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,100 Q75,70 150,100 T300,100" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,140 Q75,110 150,140 T300,140" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,180 Q75,150 150,180 T300,180" fill="none" stroke="#10b981" strokeWidth="2" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/80">Time Tracker</span>
            <span className="badge-emerald text-[9px] py-0 px-2 font-mono">Live</span>
          </div>

          <div className="relative z-10 my-4 text-center">
            <p className="text-4xl font-mono font-bold tracking-wider text-white drop-shadow-[0_2px_12px_rgba(16,185,129,0.5)]">
              {formatTime(timerSeconds)}
            </p>
            <p className="text-xs text-white/60 mt-1">Interactive Mentoring Session</p>
          </div>

          <div className="relative z-10 flex items-center justify-center gap-3">
            <button
              onClick={() => setTimerRunning(!timerRunning)}
              className="p-3 rounded-full bg-white text-black hover:bg-white/90 transition shadow-lg cursor-pointer"
              title={timerRunning ? 'Pause' : 'Start'}
            >
              {timerRunning ? <Pause size={16} /> : <Play size={16} className="ml-0.5 fill-black" />}
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="p-3 rounded-full bg-yellow-400 text-black hover:bg-yellow-500 transition shadow-lg cursor-pointer"
              title="Reset"
            >
              <Square size={16} className="fill-black" />
            </button>
          </div>
        </div>
      </div>

      <ConfirmAttendanceModal
        session={pendingConfirmSession}
        onClose={() => setPendingConfirmSession(null)}
        onConfirmed={async () => {
          setPendingConfirmSession(null);
          try {
            const metricsRes = await apiClient.get('/dashboard/me/session-metrics');
            const m = metricsRes.data?.data?.metrics;
            if (m) {
              setMetrics((prev) => ({
                ...prev,
                totalSessions: m.total_sessions ?? prev.totalSessions,
                conductedSessions: m.conducted_sessions ?? prev.conductedSessions,
                attendanceRate: m.attendance_rate !== undefined ? Math.round(m.attendance_rate) : prev.attendanceRate,
              }));
            }
          } catch {
            // Best-effort refresh
          }
        }}
      />
    </div>
  );
}

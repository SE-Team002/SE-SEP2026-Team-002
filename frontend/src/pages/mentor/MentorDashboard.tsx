import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { MessageSquare, Users, Calendar, ArrowUpRight, Play, Pause, Square, Clock } from 'lucide-react';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import { mentorshipsApi, type SessionMetricsResponse } from '@/api/mentorships';
import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';
import AllotmentInbox from '@/components/mentor/AllotmentInbox';

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function MentorDashboard() {
  const { user } = useAuth();
  const [mentees, setMentees] = useState<MentorMenteeItem[]>([]);
  const [metrics, setMetrics] = useState<SessionMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => setTimerSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    Promise.all([
      mentorsApi.getMeMentees().catch(() => []),
      mentorshipsApi.getSessionMetrics().catch(() => null),
    ])
      .then(([list, sessMetrics]) => {
        setMentees(list);
        setMetrics(sessMetrics);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalSessions = metrics?.metrics.conducted_sessions ?? mentees.reduce((sum, item) => sum + (item.session_summary?.completed || 0), 0);
  const scheduledSessions = metrics?.metrics.scheduled_sessions ?? 0;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentor Workspace</h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Welcome back, {user?.name || 'Mentor'}. Manage incoming requests, sessions, and active mentees.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/mentor/mentees" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <Users size={14} /> My Mentees
          </Link>
          <Link to="/dashboard/mentor/messages" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
            <MessageSquare size={14} /> Messages
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <p className="text-xs text-black/50 dark:text-white/50">Active Mentees</p>
          <p className="text-2xl font-bold font-mono mt-1">{mentees.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-black/50 dark:text-white/50">Completed Sessions</p>
          <p className="text-2xl font-bold font-mono mt-1">{totalSessions}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-black/50 dark:text-white/50">Scheduled Sessions</p>
          <p className="text-2xl font-bold font-mono mt-1">{scheduledSessions}</p>
        </div>
        <div className="card p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-black/50 dark:text-white/50">Session Timer</p>
            <p className="text-lg font-bold font-mono mt-0.5 flex items-center gap-1.5">
              <Clock size={14} className="text-emerald-500" /> {formatTime(timerSeconds)}
            </p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="btn-primary p-2 rounded-xl"
              title={timerRunning ? 'Pause' : 'Start'}
            >
              {timerRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="btn-secondary p-2 rounded-xl"
              title="Reset"
            >
              <Square size={13} />
            </button>
          </div>
        </div>
      </div>

      <AllotmentInbox compact />

      <IncomingRequestsPanel compact />

      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">Active Mentees</h2>
          <Link to="/dashboard/mentor/mentees" className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            Manage sessions &amp; progress <ArrowUpRight size={13} />
          </Link>
        </div>

        {loading ? (
          <p className="text-xs text-black/50 dark:text-white/50">Loading mentees...</p>
        ) : mentees.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No active mentees yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {mentees.map((item) => (
              <div key={item.relationship.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{item.student?.display_name || 'Student'}</p>
                  <p className="text-xs text-black/50 dark:text-white/50 flex items-center gap-1 mt-0.5">
                    <Calendar size={12} /> {item.session_summary?.completed || 0}/{item.session_summary?.total || 0} sessions
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Link to="/dashboard/mentor/mentees" className="btn-secondary text-xs py-1.5 px-3">
                    Sessions
                  </Link>
                  <Link to="/dashboard/mentor/messages" className="btn-primary text-xs py-1.5 px-3">
                    Chat
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

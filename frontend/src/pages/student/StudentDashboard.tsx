import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar,
  ArrowUpRight,
  Video,
  Sparkles,
  Play,
  Pause,
  Square,
  MessageSquare,
  CheckCircle2,
  Target,
} from 'lucide-react';
import { studentsApi, type MeStudentProfile } from '@/api/students';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type SessionMetricsResponse,
  type SkillBridgeResponse,
} from '@/api/mentorships';
import SkillRadarChart from '@/components/common/SkillRadarChart';

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<MeStudentProfile | null>(null);
  const [mentor, setMentor] = useState<Record<string, unknown> | null>(null);
  const [relationship, setRelationship] = useState<Record<string, unknown> | null>(null);
  const [pendingMentor, setPendingMentor] = useState<Record<string, unknown> | null>(null);
  const [sessions, setSessions] = useState<MentorshipSessionItem[]>([]);
  const [metrics, setMetrics] = useState<SessionMetricsResponse | null>(null);
  const [skillBridge, setSkillBridge] = useState<SkillBridgeResponse | null>(null);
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
      studentsApi.getMeProfile().catch(() => null),
      studentsApi.getMeMentorship().catch(() => null),
      mentorshipsApi.getSessionMetrics().catch(() => null),
      mentorshipsApi.getSkillBridge().catch(() => null),
    ])
      .then(([prof, mentorship, sessMetrics, bridge]) => {
        setProfile(prof);
        setMetrics(sessMetrics);
        setSkillBridge(bridge);
        if (mentorship) {
          setRelationship(mentorship.relationship || null);
          setMentor(mentorship.mentor || null);
          setPendingMentor(mentorship.pendingMentor || null);
          setSessions((mentorship.sessions as unknown as MentorshipSessionItem[]) || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const totalSessions = metrics?.metrics.total_sessions ?? sessions.length;
  const conductedSessions = metrics?.metrics.conducted_sessions ?? 0;
  const scheduledSessions = metrics?.metrics.scheduled_sessions ?? 0;
  const completionRate = totalSessions > 0 ? Math.round((conductedSessions / totalSessions) * 100) : 0;
  const nextSession = metrics?.next_session || sessions.find((s) => s.status === 'scheduled') || null;
  const actionItems = sessions.flatMap((s) => s.action_items || []).slice(0, 5);
  const mentorName = mentor ? String(mentor.display_name || 'Assigned Mentor') : null;
  const mentorInitials = mentorName
    ? mentorName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'ML';

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Student Workspace</h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Welcome back, {user?.name || 'Student'}. Live mentorship progress and Skill-Bridge overview.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/student/discover" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <Sparkles size={14} /> Find Mentors
          </Link>
          <Link to="/dashboard/student/messages" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
            <MessageSquare size={14} /> Messages
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">Loading dashboard...</div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-5">
          {/* Left 2 columns */}
          <div className="lg:col-span-2 space-y-5">
            {/* Mentor Guidance Card */}
            {relationship && mentor ? (
              <div className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                      {mentorInitials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-bold text-base">{mentorName}</h2>
                        <span className="badge-emerald text-[10px]">Active Mentor</span>
                      </div>
                      <p className="text-xs text-black/60 dark:text-white/60">
                        {String(mentor.current_role || '')} {mentor.company ? `• ${String(mentor.company)}` : ''}
                      </p>
                    </div>
                  </div>
                  <Link to="/dashboard/student/mentorship" className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                    Tracker <ArrowUpRight size={13} />
                  </Link>
                </div>

                {nextSession ? (
                  <div className="p-3.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-emerald-500 shrink-0" />
                      <span>
                        <strong>Next session:</strong> {nextSession.topic || 'Mentorship Sync'} ({nextSession.scheduled_at})
                      </span>
                    </div>
                    {nextSession.meeting_link && (
                      <a href={nextSession.meeting_link} target="_blank" rel="noreferrer" className="btn-primary text-[11px] py-1 px-2.5 inline-flex items-center gap-1">
                        <Video size={12} /> Join
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-black/50 dark:text-white/50">No upcoming session scheduled yet.</p>
                )}
              </div>
            ) : pendingMentor ? (
              <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="badge-yellow text-[10px]">Pending Allotment</span>
                  <h2 className="font-bold text-base mt-1">
                    Waiting for {String(pendingMentor.display_name || 'your assigned mentor')} to accept
                  </h2>
                  <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                    Your mentor match has been assigned and will activate once the mentor accepts it.
                    You cannot request another mentor until then.
                  </p>
                </div>
                <Link to="/dashboard/student/requests" className="btn-secondary text-xs py-2 px-4 shrink-0">
                  View Status
                </Link>
              </div>
            ) : (
              <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="badge-yellow text-[10px]">
                    {profile?.seeking_mentor === false ? 'Opted Out of Matching' : 'Seeking Mentor'}
                  </span>
                  <h2 className="font-bold text-base mt-1">No active mentor paired yet</h2>
                  <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                    Browse AI-ranked mentors in Mentor Discovery and submit a mentorship request.
                  </p>
                </div>
                <Link to="/dashboard/student/discover" className="btn-primary text-xs py-2 px-4 shrink-0">
                  Browse Mentors
                </Link>
              </div>
            )}

            {/* Session Action Items & Skill-Bridge */}
            <div className="grid sm:grid-cols-2 gap-5">
              <div className="card p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" /> Session Action Items
                </h3>
                {actionItems.length === 0 ? (
                  <p className="text-xs text-black/50 dark:text-white/50">
                    Action items from logged sessions will appear here.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {actionItems.map((item, idx) => (
                      <li key={idx} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="card p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <Target size={15} className="text-emerald-500" /> Skill-Bridge Alignment
                </h3>
                {skillBridge?.next_topic ? (
                  <div className="space-y-1">
                    <p className="text-xs text-black/70 dark:text-white/70">
                      <strong>Next topic:</strong>{' '}
                      {typeof skillBridge.next_topic === 'string'
                        ? skillBridge.next_topic
                        : skillBridge.next_topic.title}
                    </p>
                    {typeof skillBridge.next_topic !== 'string' && skillBridge.next_topic.reason && (
                      <p className="text-[11px] text-black/50 dark:text-white/50">
                        {skillBridge.next_topic.reason}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-black/50 dark:text-white/50">
                    Update your skills in Profile to compute your Skill-Bridge alignment.
                  </p>
                )}
                {typeof skillBridge?.alignment_percent === 'number' && (
                  <p className="text-xl font-bold font-mono text-emerald-500">
                    {Math.round(skillBridge.alignment_percent)}% aligned
                  </p>
                )}
                {(skillBridge?.axes || []).length >= 3 && (
                  <SkillRadarChart axes={skillBridge?.axes || []} size={210} />
                )}
                {(skillBridge?.rings?.target_gaps || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(skillBridge?.rings?.target_gaps || []).slice(0, 5).map((sk) => (
                      <span key={sk} className="badge-yellow text-[10px] px-2 py-0.5">{sk}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column: Task/Session Progress SVG Gauge + Live Session Timer */}
          <div className="space-y-5">
            <div className="card p-5 flex flex-col items-center text-center space-y-3">
              <h3 className="font-bold text-sm self-start">Session Progress</h3>
              <svg className="w-48 h-28" viewBox="0 0 200 110">
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-black/10 dark:text-white/10"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="14"
                  strokeDasharray="251.2"
                  strokeDashoffset={251.2 * (1 - completionRate / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <p className="text-2xl font-bold font-mono -mt-6">{completionRate}%</p>
              <p className="text-xs text-black/50 dark:text-white/50">
                {conductedSessions} completed · {scheduledSessions} scheduled
              </p>
            </div>

            <div className="card p-5 space-y-3">
              <h3 className="font-bold text-sm">Study / Session Timer</h3>
              <p className="text-3xl font-bold font-mono text-center py-2">{formatTime(timerSeconds)}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((v) => !v)}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                >
                  {timerRunning ? <Pause size={13} /> : <Play size={13} />}
                  {timerRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(0);
                  }}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                >
                  <Square size={13} /> Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

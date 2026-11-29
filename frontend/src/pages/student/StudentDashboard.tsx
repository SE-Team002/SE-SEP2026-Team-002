import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Calendar, MessageSquare, Sparkles, ArrowUpRight } from 'lucide-react';
import { studentsApi, type BackendMentorshipRequest, type MeStudentProfile } from '@/api/students';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<MeStudentProfile | null>(null);
  const [mentor, setMentor] = useState<Record<string, unknown> | null>(null);
  const [relationship, setRelationship] = useState<Record<string, unknown> | null>(null);
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentsApi.getMeProfile().catch(() => null),
      studentsApi.getMeMentorship().catch(() => null),
      studentsApi.getMeRequests().catch(() => []),
    ])
      .then(([prof, mentorship, reqs]) => {
        setProfile(prof);
        setRequests(reqs);
        if (mentorship) {
          setRelationship(mentorship.relationship || null);
          setMentor(mentorship.mentor || null);
          setSessions(mentorship.sessions || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Student Workspace</h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Welcome back, {user?.name || 'Student'}.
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
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading dashboard...
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="card p-5">
              <p className="text-xs text-black/50 dark:text-white/50">Mentorship Status</p>
              <p className="text-lg font-bold mt-1">
                {relationship ? 'Active Match' : profile?.seeking_mentor === false ? 'Opted Out' : 'Seeking Mentor'}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs text-black/50 dark:text-white/50">Sessions Logged</p>
              <p className="text-2xl font-bold mt-1">{sessions.length}</p>
            </div>
            <div className="card p-5">
              <p className="text-xs text-black/50 dark:text-white/50">Submitted Requests</p>
              <p className="text-2xl font-bold mt-1">{requests.length}</p>
            </div>
          </div>

          {relationship && mentor ? (
            <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="badge-emerald text-[10px] font-bold">Assigned Mentor</span>
                <h2 className="text-lg font-bold">{String(mentor.display_name || 'Your Mentor')}</h2>
                <p className="text-xs text-black/60 dark:text-white/60">
                  {String(mentor.current_role || '')} {mentor.company ? `· ${String(mentor.company)}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link to="/dashboard/student/mentorship" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1">
                  <Calendar size={13} /> Mentorship Tracker
                </Link>
                <Link to="/dashboard/student/messages" className="btn-primary text-xs py-2 px-3 flex items-center gap-1">
                  Open Chat <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-bold text-base">No active mentor yet</h2>
                <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                  Update your profile skills and browse AI-ranked mentors in Mentor Discovery.
                </p>
              </div>
              <Link to="/dashboard/student/discover" className="btn-primary text-xs py-2 px-4 shrink-0">
                Browse Suggested Mentors
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
